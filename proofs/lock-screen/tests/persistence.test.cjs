const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { mkdtempSync, realpathSync, rmSync } = require('node:fs');
const { join, dirname, basename } = require('node:path');
const { tmpdir } = require('node:os');
const { DatabaseSync } = require('node:sqlite');
const { test } = require('node:test');
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const sql = require('../native/ProofSQL.json');
// Installed v2-v4 fixture writers, not the production creation path.
const legacyStartSession = "INSERT INTO proof_session_v2 (slot,session_id) VALUES (1,:sessionID)";
const legacyStartSets = "WITH fixture(n,p,r) AS (VALUES(1,40,8),(2,50,8),(3,45,10)) INSERT INTO proof_sets_v2(session_id,set_id,ordinal,planned_pounds,planned_reps,pounds,reps) SELECT :sessionID,:sessionID || ':set:' || n,n,p,r,p,r FROM fixture";

function removeFixture(dir) {
  const target = realpathSync(dir);
  assert.equal(dirname(target), realpathSync(tmpdir()));
  assert.ok(basename(target).startsWith('swoldier-'));
  rmSync(target, { recursive: true });
}

// Production SQL; JS migration/transaction/publication wrapper, NOT Swift execution.
function statement(db, text, params = {}) {
  const parameters = text.replace(/'(?:''|[^'])*'/g, ''); // Ignore colons inside SQL string literals.
  const names = [...new Set([...parameters.matchAll(/:([a-zA-Z][a-zA-Z0-9]*)/g)].map(m => m[1]))];
  const selected = Object.fromEntries(names.map(n => {
    if (!(n in params)) throw Error('Missing parameter ' + n);
    // ProofStore.withStatement binds every parameter using sqlite3_bind_text.
    // Keep that boundary faithful; numeric JS bindings can hide affinity bugs.
    return [n, String(params[n])];
  }));
  return { stmt: db.prepare(text), selected };
}
function run(db, text, params) {
  const { stmt, selected } = statement(db, text, params);
  return stmt.run(selected).changes;
}
function all(db, text, params) {
  const { stmt, selected } = statement(db, text, params);
  return stmt.all(selected).map(r => ({ ...r }));
}
function transaction(db, fn, immediate = true) {
  db.exec(immediate ? 'BEGIN IMMEDIATE' : 'BEGIN');
  try { const result = fn(); db.exec('COMMIT'); return result; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}
function migrate(db) {
  if (db.prepare('PRAGMA user_version').get().user_version >= 8) return;
  transaction(db, () => {
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (version >= 8) return;
    if (version < 2) {
      const cols = new Set(db.prepare('PRAGMA table_info(proof_set)').all().map(r => r.name));
      for (const m of sql.migrations) if (!cols.has(m.column)) db.exec(m.statement);
      for (const text of [...sql.schemaV2, ...sql.importLegacy]) db.exec(text);
    }
    if (version < 3) for (const text of sql.migrationsV3) db.exec(text);
    if (version < 4) for (const text of sql.migrationsV4) db.exec(text);
    if (version < 5) for (const text of sql.migrationsV5) db.exec(text);
    if (version < 6) for (const text of sql.migrationsV6) db.exec(text);
    if (version < 7) for (const text of sql.migrationsV7) db.exec(text);
    for (const text of sql.migrationsV8) db.exec(text);
    db.exec('PRAGMA user_version = 8');
  });
}
function open(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout = 2000; PRAGMA synchronous = FULL');
  db.exec(sql.schema); migrate(db); return db;
}
function read(db, now = 1000) {
  return transaction(db, () => readInternal(db, now), false);
}
function readInternal(db, now = 1000) {
  const session = all(db, sql.readSession)[0];
  if (!session) return null;
  const params = { sessionID: session.session_id, restID: session.active_rest_id, now };
  const allSets = all(db, sql.readSets, params);
  const sets = allSets.filter(s => s.exercise_id === session.active_exercise_id);
  const exercises = all(db, sql.readExercises, params);
  const current = sets.find(s => !s.completed && s.skipped_at==null) ?? sets.at(-1);
  const rest = all(db, sql.readRest, params)[0] ?? null;
  // Positional projection deliberately follows Swift's separate snapshot mapping.
  const values = rest ? Object.values(rest) : [];
  return { actionToken:session.action_token, sessionID: session.session_id, setID: current.set_id, restID: session.active_rest_id,
    sets, allSets, exercises, exerciseID:session.active_exercise_id, finishedAt:session.finished_at,
    recordCount: allSets.filter(s => s.completed).length, plannedSetsRecorded: sets.every(s => s.completed || s.skipped_at!=null),
    deadline: values[0] ?? null, skippedAt: values[1] ?? null,
    restState: values[2] ?? 'not_started', remaining: values[3] ?? 0,
    continuedAt: values[4] ?? null, restSetID: values[5] ?? null, undoneAt: values[6] ?? null, awaitingContinue: rest !== null && values[4] == null };
}
function start(db, sessionID = randomUUID()) {
  return transaction(db, () => {
    if(run(db, sql.startSession, { sessionID })===1) {
      run(db,sql.startExercises,{sessionID});run(db, sql.startSets, { sessionID });run(db,sql.registerFixture,{sessionID});
    }
    return readInternal(db);
  });
}
function act(db, ids, action, now = 1000, delta = 0) {
  return transaction(db, () => {
    const before=readInternal(db,now);
    if(!before || (ids.actionToken??"legacy")!==before.actionToken) return before;
    const p = { ...ids, actionToken:ids.actionToken??"legacy", newToken:randomUUID(), skipToken:ids.actionToken??"legacy", now, delta, newRestID: randomUUID(), newSetID: randomUUID() };
    if(action==='skipSet'||action==='finishEarly') {
      if(before.setID===ids.setID && before.restID===ids.restID && run(db,sql[action==='skipSet'?'skipSet':'skipRemaining'],p)>0) assert.equal(run(db,sql.rotateActionToken,p),1);
    } else if(action==='undoSkip'){
      if(run(db,sql.undoSkip,p)>0)assert.equal(run(db,sql.rotateActionToken,p),1);
    } else if (action === 'complete') {
      run(db, sql.countCompleteRequest, p);
      if (run(db, sql.complete, p) === 1) {
        assert.equal(run(db, sql.createRest, p), 1); assert.equal(run(db, sql.advanceRest, p), 1);
      }
    } else if(action==='nextExercise') {
      if(run(db,sql.finishExercise,p)===1) assert.equal(run(db,sql.advanceExercise,p),1);
    } else if(action==='finishWorkout') {
      if(run(db,sql.finishLastExercise,p)===1) assert.equal(run(db,sql.finishWorkout,p),1);
    } else if (action === 'undo') {
      if (run(db, sql.undo, p) === 1) assert.equal(run(db, sql.markUndone, p), 1);
    } else { run(db, sql[action === 'skip' ? 'continueRest' : action], p); }
    return readInternal(db, now);
  });
}
function reset(db) { transaction(db, () => {
  const current=readInternal(db);
  if(current)assert.equal(all(db,sql.readWorkout,{sessionID:current.sessionID})[0].routine_id,null,'routine reset forbidden');
  sql.reset.forEach(q => db.exec(q));
}); }
function ids(s) { return { actionToken:s.actionToken, sessionID: s.sessionID, setID: s.setID, restID: s.restID }; }
function undoIDs(s) { return { ...ids(s), setID: s.restSetID }; }
function current(s) { return s.sets.find(r => !r.completed && r.skipped_at==null) ?? s.sets.at(-1); }
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'swoldier-three-'));
  const path = join(dir, 'proof.sqlite3'); const db = open(path);
  t.after(() => { db.close(); removeFixture(dir); });
  return { db, path, dir, initial: start(db) };
}
function finishActive(db, state, now=2000) {
  let s=state;
  while(!s.plannedSetsRecorded) {
    if(s.awaitingContinue) s=act(db,ids(s),'continueRest',now);
    s=act(db,ids(s),'complete',now); now+=30;
  }
  return s;
}
function legacy(path, completed, rest = null, skipped = null) {
  const db = new DatabaseSync(path); db.exec(sql.schema);
  const setID = randomUUID(), sessionID = randomUUID();
  db.prepare('INSERT INTO proof_set VALUES(1,?,?,40,9,?,6)').run(sessionID, setID, completed);
  if (rest !== null) {
    sql.migrations.forEach(m => db.exec(m.statement));
    db.prepare('UPDATE proof_set SET rest_deadline=?,rest_skipped_at=?').run(rest, skipped);
  }
  db.close(); return { sessionID, setID };
}

// Start orchestration below is a separate JS wrapper over shipped SQL, NOT Swift execution.
function routineSeed(overrides={}) {
  return {id:'routine-a',revision:1,name:'Fictional saved routine',exercises:[
    {exerciseID:'stable-a',name:'Fictional decimal press',trackRest:true,restSeconds:60,sets:[{pounds:42.25,reps:8}]},
    {exerciseID:'stable-b',name:'Fictional reps only',trackRest:false,restSeconds:null,sets:[{pounds:null,reps:12}]},
  ],...overrides};
}
function resolutionToken(s){return JSON.stringify([s.actionToken,s.restID,s.exerciseID,s.continuedAt,s.finishedAt,s.allSets.map(r=>[r.set_id,r.edit_revision,r.completion_attempts])]);}
function startRoutine(db,seed,requestID=randomUUID(),load=()=>structuredClone(seed),resolution=null) {
  return transaction(db,()=>{
    const prior=all(db,sql.startRequest,{requestID})[0];let current=readInternal(db);
    if(prior){
      assert.equal(prior.routine_id,seed.id,'request routine mismatch');assert.equal(prior.routine_revision,seed.revision,'request revision mismatch');
      assert.equal(current?.sessionID,prior.session_id,'earlier request');return current;
    }
    if(resolution){assert.ok(current&&current.finishedAt===null,'changed workout');assert.equal(resolution.sessionID,current.sessionID,'changed session');assert.equal(resolution.token,resolutionToken(current),'changed workout');assert.ok(['finish','discard'].includes(resolution.choice));}
    const captured=load();assert.equal(captured.id,seed.id);assert.equal(captured.revision,seed.revision,'stale routine revision');
    assert.ok(captured.exercises.length&&captured.exercises.every(e=>e.sets.length),'empty routine');
    if(current&&current.finishedAt===null){
      assert.ok(resolution,'unfinished workout');assert.equal(resolution.sessionID,current.sessionID,'changed session');assert.equal(resolution.token,resolutionToken(current),'changed workout');
      const params={sessionID:current.sessionID,actionToken:current.actionToken,newToken:randomUUID(),now:resolution.now??5000};
      if(resolution.choice==='discard'){sql.discardWorkout.forEach(q=>run(db,q,params));current=null;}
      else {assert.equal(resolution.choice,'finish');run(db,sql.resolveSkip,params);run(db,sql.resolveRest,params);run(db,sql.resolveExercises,params);assert.equal(run(db,sql.resolveWorkout,params),1);current=readInternal(db);}
    }
    if(current){assert.equal(run(db,sql.archiveWorkout,{sessionID:current.sessionID,archived:JSON.stringify(current)}),1);assert.equal(run(db,sql.clearFinishedPointer),1);}
    const params={sessionID:randomUUID(),requestID,snapshot:JSON.stringify(captured)};
    assert.equal(run(db,sql.startSession,params),1);run(db,sql.registerRoutine,params);run(db,sql.snapshotExercises,params);run(db,sql.snapshotSets,params);
    return readInternal(db);
  });
}
function routineFixture(t,seed=routineSeed()) {const f=fixture(t);reset(f.db);return {...f,seed,initial:startRoutine(f.db,seed)};}
function finishAll(db,state,now=3000){
  let s=state;
  while(!s.finishedAt){
    s=finishActive(db,s,now);now+=100;s=act(db,ids(s),'continueRest',now);
    s=act(db,ids(s),s.exercises.some(e=>e.ordinal>s.exercises.find(e=>e.exercise_id===s.exerciseID).ordinal)?'nextExercise':'finishWorkout',now+1);
  }
  return s;
}

if (!isMainThread) {
  const db = open(workerData.path);
  try {
    if(workerData.action==='startRoutine')startRoutine(db,workerData.seed,workerData.requestID,()=>workerData.seed,workerData.resolution);
    else act(db, workerData.ids, workerData.action ?? 'complete', workerData.now ?? 1000);
    parentPort.postMessage('done');
  }
  finally { db.close(); }
} else {
  test('three independent planned defaults and stable identities survive reopening/start', t => {
    const { db, path, initial } = fixture(t);
    assert.deepEqual(initial.sets.map(s => [s.planned_pounds,s.planned_reps,s.pounds,s.reps]), [[40,8,40,8],[50,8,50,8],[45,10,45,10]]);
    assert.equal(new Set(initial.sets.map(s => s.set_id)).size, 3);
    assert.deepEqual(start(db), initial);
    const reopened = open(path); try { assert.deepEqual(read(reopened), initial); } finally { reopened.close(); }
  });
  test('first completion freezes 40 x 9, starts rest and immediately selects planned 50 x 8', t => {
    const { db, initial } = fixture(t);
    act(db, ids(initial), 'reps', 1000, 1);
    const s = act(db, ids(initial), 'complete');
    assert.equal(s.recordCount, 1); assert.equal(s.deadline, 1020);
    assert.deepEqual([s.sets[0].pounds,s.sets[0].reps,s.sets[0].planned_reps], [40,9,8]);
    assert.deepEqual([current(s).ordinal,current(s).pounds,current(s).reps], [2,50,8]);
  });
  test('draft edits during rest persist without changing plan, recorded set, or deadline', t => {
    const { db, initial, path } = fixture(t);
    let s = act(db, ids(initial), 'complete'); const original = { ...s.sets[0] };
    s = act(db, ids(s), 'weight', 1004, 5); s = act(db, ids(s), 'reps', 1005, -1);
    const reopened = open(path);
    try {
      s = read(reopened, 1008);
      assert.deepEqual(s.sets[0], original); assert.equal(s.deadline,1020); assert.equal(s.remaining,12);
      assert.deepEqual([current(s).pounds,current(s).reps,current(s).planned_pounds,current(s).planned_reps],[55,7,50,8]);
    } finally { reopened.close(); }
  });
  test('native SQL gate rejects early and forged-rest completion; expiry plus Continue allows unchanged action IDs', t => {
    const { db, initial } = fixture(t);
    let s = act(db, ids(initial), 'complete'); const next = ids(s);
    s = act(db, next, 'complete', 1005); assert.equal(s.recordCount,1); assert.equal(s.deadline,1020);
    s = act(db, { ...next, restID: 'none' }, 'complete', 1050); assert.equal(s.recordCount,1);
    s = act(db, next, 'complete', 1020); assert.equal(s.recordCount,1);
    s = act(db, next, 'continueRest', 1020);
    s = act(db, next, 'complete', 1020); assert.equal(s.recordCount,2); assert.equal(s.deadline,1040);
    assert.equal(current(s).ordinal,3);
  });
  test('Skip never completes; repeated/stale/expired Skip cannot cancel a later rest', t => {
    const { db, initial } = fixture(t);
    let s = act(db, ids(initial), 'complete'); const oldSkip = ids(s);
    s = act(db, oldSkip, 'skip', 1003); assert.equal(s.recordCount,1); assert.equal(current(s).ordinal,2);
    s = act(db, oldSkip, 'skip', 1004); assert.equal(s.skippedAt,1003);
    s = act(db, oldSkip, 'complete', 1005); const later = ids(s);
    s = act(db, oldSkip, 'skip', 1006); assert.equal(s.restState,'running'); assert.equal(s.skippedAt,null);
    s = act(db, later, 'skip', 1025); assert.equal(s.restState,'expired'); assert.equal(s.skippedAt,null);
  });
  test('overlapping duplicate Complete saves only its explicit set and never the next draft', async t => {
    const { db, path, initial } = fixture(t);
    await Promise.all([1,2].map(() => new Promise((resolve,reject) => {
      const w = new Worker(__filename,{workerData:{path,ids:ids(initial)}});
      w.once('error',reject);w.once('exit',code => code ? reject(Error('Worker failed')) : resolve());
    })));
    let s = read(db); assert.equal(s.recordCount,1); assert.equal(s.sets[0].completion_attempts,2);
    assert.equal(current(s).ordinal,2); assert.equal(s.deadline,1020);
    s = act(db, ids(initial), 'complete', 1100); assert.equal(s.recordCount,1); assert.equal(s.deadline,1020);
  });
  test('exactly three distinct actual records; no fourth set or implicit finish', t => {
    const { db, initial } = fixture(t); let s;
    act(db, ids(initial), 'reps', 1000, 1); s=act(db,ids(initial),'complete');
    s=act(db,ids(s),'weight',1001,5); s=act(db,ids(s),'reps',1002,-1);
    s=act(db,ids(s),'skip',1003); s=act(db,ids(s),'complete',1004);
    s=act(db,ids(s),'reps',1005,1); s=act(db,ids(s),'continueRest',1024); s=act(db,ids(s),'complete',1024);
    assert.equal(s.plannedSetsRecorded,true);assert.equal(s.recordCount,3);assert.equal(s.sets.length,3);
    assert.deepEqual(s.sets.map(r=>[r.pounds,r.reps]),[[40,9],[55,7],[45,11]]);
    s=act(db,ids(s),'complete',1100);assert.equal(s.recordCount,3);assert.equal(s.deadline,1044);
    s=act(db,ids(s),'weight',1101,5);assert.equal(s.sets[2].pounds,45);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM proof_rests_v2').get().n,3);
    assert.equal('finished' in s,false);
  });
  test('reset clears only fictional proof tables; old session actions cannot mutate replacement', t => {
    const { db, initial } = fixture(t); const previous=act(db,ids(initial),'complete');
    db.exec('CREATE TABLE unrelated(value TEXT); INSERT INTO unrelated VALUES(\'keep\')');
    reset(db);assert.equal(read(db),null);const fresh=start(db);
    for(const action of ['complete','skip','continueRest','undo','weight','reps'])act(db,ids(previous),action,1001,1);
    assert.deepEqual(read(db),fresh);assert.equal(db.prepare('SELECT value FROM unrelated').get().value,'keep');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM proof_set').get().n,0);
  });
  test('failed rest insertion rolls completion/counter back and remains retryable', t => {
    const { db, initial } = fixture(t);
    db.exec("CREATE TRIGGER fail_rest BEFORE INSERT ON proof_rests_v2 BEGIN SELECT RAISE(ABORT,'injected'); END");
    assert.throws(()=>act(db,ids(initial),'complete'),/injected/);assert.deepEqual(read(db),initial);
    db.exec('DROP TRIGGER fail_rest');const s=act(db,ids(initial),'complete',1004);
    assert.equal(s.recordCount,1);assert.equal(s.deadline,1024);assert.equal(s.sets[0].completion_attempts,1);
  });
  test('failed commit rolls entire completion back before publication; retry succeeds', t => {
    const { db, path, initial } = fixture(t); const reader=open(path);
    try {
      reader.exec('BEGIN');reader.prepare('SELECT * FROM proof_sets_v5').all();
      db.exec('PRAGMA busy_timeout=10');assert.throws(()=>act(db,ids(initial),'complete'),/locked/);
      reader.exec('ROLLBACK');assert.deepEqual(read(db),initial);
      assert.equal(act(db,ids(initial),'complete').recordCount,1);
    } finally { reader.close(); }
  });
  test('Skip save failure preserves deadline and can be retried/reopened', t => {
    const { db, path, initial } = fixture(t);let s=act(db,ids(initial),'complete');const rest=ids(s);
    db.exec("CREATE TRIGGER fail_skip BEFORE UPDATE OF skipped_at ON proof_rests_v2 BEGIN SELECT RAISE(ABORT,'injected'); END");
    assert.throws(()=>act(db,rest,'skip',1003),/injected/);assert.equal(read(db).skippedAt,null);
    db.exec('DROP TRIGGER fail_skip');act(db,rest,'skip',1004);const reopened=open(path);
    try{s=read(reopened,1100);assert.equal(s.restState,'skipped');assert.equal(s.skippedAt,1004);assert.equal(s.deadline,1020);}finally{reopened.close();}
  });
  test('fixture limits and invalid deltas cannot edit recorded sets or routine defaults', t => {
    const { db, initial } = fixture(t);const target=ids(initial);
    db.prepare('UPDATE proof_sets_v5 SET pounds=198,reps=29 WHERE set_id=?').run(target.setID);
    act(db,target,'weight',1000,5);act(db,target,'reps',1000,1);
    let s=act(db,target,'reps',1000,2);assert.deepEqual([current(s).pounds,current(s).reps],[200,30]);
    for(let n=0;n<45;n++)act(db,target,'weight',1000,-5);
    for(let n=0;n<35;n++)act(db,target,'reps',1000,-1);
    s=act(db,target,'complete');act(db,target,'weight',1001,5);
    s=read(db);assert.deepEqual([s.sets[0].pounds,s.sets[0].reps,s.sets[0].planned_pounds,s.sets[0].planned_reps],[0,0,40,8]);
  });
  for(const completed of [0,1])test('legacy '+(completed?'completed record':'draft')+' migrates once without retroactive rest', t => {
    const dir=mkdtempSync(join(tmpdir(),'swoldier-migrate-'));const path=join(dir,'proof.sqlite3');
    const original=legacy(path,completed);const db=open(path);t.after(()=>{db.close();removeFixture(dir);});
    let s=read(db);assert.equal(s.sessionID,original.sessionID);assert.equal(s.sets[0].set_id,original.setID);
    assert.deepEqual([s.sets[0].pounds,s.sets[0].reps,s.sets[0].completed,s.sets[0].completion_attempts],[40,9,completed,6]);
    assert.equal(s.deadline,null);assert.equal(current(s).ordinal,completed?2:1);
    assert.deepEqual(s.sets.slice(1).map(r=>[r.pounds,r.reps]),[[50,8],[45,10]]);
    migrate(db);assert.deepEqual(read(db),s);
    assert.equal(db.prepare('SELECT completion_attempts FROM proof_set').get().completion_attempts,6);
    reset(db);const fresh=start(db);migrate(db);assert.deepEqual(read(db),fresh);
  });
  for(const skipped of [null,1005])test('migration preserves installed '+(skipped?'skipped':'active')+' rest and completed values', t => {
    const dir=mkdtempSync(join(tmpdir(),'swoldier-migrate-rest-'));const path=join(dir,'proof.sqlite3');legacy(path,1,1020,skipped);
    const db=open(path);t.after(()=>{db.close();removeFixture(dir);});const s=read(db,1007);
    assert.equal(s.deadline,1020);assert.equal(s.skippedAt,skipped);assert.equal(s.remaining,skipped?0:13);
    assert.equal(s.recordCount,1);assert.equal(current(s).ordinal,2);assert.equal(s.restState,skipped?'skipped':'running');
  });
  test('failed migration rolls back version/import; later retry preserves original', t => {
    const dir=mkdtempSync(join(tmpdir(),'swoldier-migrate-fail-'));const path=join(dir,'proof.sqlite3');legacy(path,1);
    const db=new DatabaseSync(path);t.after(()=>{db.close();removeFixture(dir);});sql.schemaV2.forEach(q=>db.exec(q));
    db.exec("CREATE TRIGGER fail_import BEFORE INSERT ON proof_sets_v2 BEGIN SELECT RAISE(ABORT,'injected'); END");
    assert.throws(()=>migrate(db),/injected/);assert.equal(db.prepare('PRAGMA user_version').get().user_version,0);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM proof_session_v2').get().n,0);
    assert.equal(db.prepare('SELECT reps FROM proof_set').get().reps,9);
    db.exec('DROP TRIGGER fail_import');migrate(db);assert.equal(read(db).recordCount,1);
  });
  test('partial legacy rest migration retains an expired deadline without backfilling a new rest', t => {
    const dir=mkdtempSync(join(tmpdir(),'swoldier-partial-'));const path=join(dir,'proof.sqlite3');legacy(path,1);
    const partial=new DatabaseSync(path);partial.exec(sql.migrations[0].statement);
    partial.prepare('UPDATE proof_set SET rest_deadline=980').run();partial.close();
    const db=open(path);t.after(()=>{db.close();removeFixture(dir);});const s=read(db,1000);
    assert.equal(s.recordCount,1);assert.equal(s.deadline,980);assert.equal(s.skippedAt,null);
    assert.equal(s.restState,'expired');assert.equal(s.remaining,0);assert.equal(current(s).ordinal,2);
  });
  test('future-set IDs and stale edits/Complete cannot target the current next draft', t => {
    const { db, initial }=fixture(t);const old=ids(initial);
    const future={...old,setID:initial.sets[2].set_id};
    assert.equal(act(db,future,'complete').recordCount,0);
    let s=act(db,old,'complete');const next={...current(s)};
    act(db,old,'reps',1001,1);act(db,old,'weight',1001,5);s=act(db,old,'complete',1100);
    assert.equal(s.recordCount,1);assert.deepEqual(current(s),next);assert.equal(s.deadline,1020);
  });
  for (const when of [1005, 1020, 1050]) test('Continue at '+when+' persists acknowledgement separately from elapsed rest', t => {
    const {db,path,initial}=fixture(t);
    let before=act(db,ids(initial),'complete');
    before=act(db,ids(before),'reps',1001,2); // Existing draft edits must survive.
    const reopenBefore=open(path);
    try {
      const pending=read(reopenBefore,when);
      assert.equal(pending.awaitingContinue,true);
      assert.equal(pending.restState,when < 1020 ? 'running':'expired');
    } finally { reopenBefore.close(); }
    const after=act(db,ids(before),'continueRest',when);
    assert.equal(after.continuedAt,when); assert.equal(after.awaitingContinue,false);
    assert.equal(after.skippedAt,when < 1020 ? when:null);
    assert.equal(after.restState,when < 1020 ? 'skipped':'expired');
    assert.equal(after.deadline,1020); assert.equal(after.remaining,0);
    assert.deepEqual(after.sets,before.sets); assert.equal(after.recordCount,1);
    assert.deepEqual(act(db,ids(before),'continueRest',when+1),after);
    const reopenAfter=open(path);
    try { assert.deepEqual(read(reopenAfter,when+50),after); migrate(reopenAfter); assert.deepEqual(read(reopenAfter,when+50),after); }
    finally { reopenAfter.close(); }
  });
  test('stale or forged Continue cannot dismiss a later rest or mutate sets/counts', t => {
    const {db,initial}=fixture(t);
    const first=act(db,ids(initial),'complete'); const old=ids(first);
    act(db,old,'continueRest',1001);
    const second=act(db,old,'complete',1002);
    for (const wrong of [old,{...ids(second),sessionID:'old'}, {...ids(second),setID:first.setID}]) {
      const result=act(db,wrong,'continueRest',1003);
      assert.equal(result.continuedAt,null); assert.equal(result.skippedAt,null);
      assert.equal(result.deadline,1022); assert.equal(result.awaitingContinue,true);
      assert.deepEqual(result.sets,second.sets);
    }
  });
  test('Continue COMMIT failure rolls acknowledgement and early skip back; retry succeeds', t => {
    const {db,path,initial}=fixture(t);const pending=act(db,ids(initial),'complete');
    const reader=open(path);
    try {
      reader.exec('BEGIN');reader.prepare('SELECT * FROM proof_rests_v2').all();
      db.exec('PRAGMA busy_timeout=10');
      assert.throws(()=>act(db,ids(pending),'continueRest',1003),/locked/);
      reader.exec('ROLLBACK');assert.deepEqual(read(db),pending);
      const retried=act(db,ids(pending),'continueRest',1004);
      assert.equal(retried.continuedAt,1004);assert.equal(retried.skippedAt,1004);
      assert.deepEqual(retried.sets,pending.sets);
    } finally {reader.close();}
  });
  test('final rest requires Continue even at zero; acknowledgement never creates a fourth set', t => {
    const {db,initial,path}=fixture(t);let s=initial;
    for(let n=0;n<3;n++) {
      if(n) s=act(db,ids(s),'continueRest',1000+n*30);
      s=act(db,ids(s),'complete',1000+n*30);
    }
    const allSaved=s.sets;
    assert.equal(s.plannedSetsRecorded,true);assert.equal(s.awaitingContinue,true);
    const reopened=open(path);
    try {s=read(reopened,1100);assert.equal(s.restState,'expired');assert.equal(s.awaitingContinue,true);}finally{reopened.close();}
    s=act(db,ids(s),'continueRest',1100);
    assert.equal(s.awaitingContinue,false);assert.equal(s.skippedAt,null);
    assert.equal(s.plannedSetsRecorded,true);assert.equal(s.recordCount,3);
    assert.deepEqual(s.sets,allSaved);assert.equal('finished' in s,false);
    assert.deepEqual(act(db,ids(s),'continueRest',1200),s);
  });
  for(const [label,deadline,skipped] of [['active',1020,null],['expired',980,null],['skipped',1020,990]]) {
    test('installed v2 '+label+' migration preserves all rows; only skipped is acknowledged', t => {
      const dir=mkdtempSync(join(tmpdir(),'swoldier-v2-'));const path=join(dir,'proof.sqlite3');
      const old=new DatabaseSync(path);old.exec(sql.schema);sql.schemaV2.forEach(q=>old.exec(q));
      run(old,legacyStartSession,{sessionID:'installed'});run(old,legacyStartSets,{sessionID:'installed'});
      old.exec("UPDATE proof_sets_v2 SET pounds=41,reps=9,completed=1,completion_attempts=6 WHERE ordinal=1; UPDATE proof_sets_v2 SET pounds=55,reps=7 WHERE ordinal=2");
      old.prepare('INSERT INTO proof_rests_v2 VALUES(?,?,?,?,?)').run('installed','installed:set:1:rest','installed:set:1',deadline,skipped);
      old.exec("UPDATE proof_session_v2 SET active_rest_id='installed:set:1:rest'; PRAGMA user_version=2");
      const oldSets=old.prepare('SELECT * FROM proof_sets_v2 ORDER BY ordinal').all();old.close();
      const db=open(path);t.after(()=>{db.close();removeFixture(dir);});
      let s=read(db,1000);assert.equal(s.deadline,deadline);assert.equal(s.skippedAt,skipped);
      assert.equal(s.continuedAt,skipped);assert.equal(s.awaitingContinue,skipped==null);
      assert.deepEqual(db.prepare('SELECT * FROM proof_sets_v2 ORDER BY ordinal').all(),oldSets);
      assert.equal(db.prepare('PRAGMA user_version').get().user_version,8);
      migrate(db);assert.deepEqual(read(db,1000),s);
    });
  }
  test('v3 migration failure rolls back additive column/backfill, preserving installed v2 data', t => {
    const dir=mkdtempSync(join(tmpdir(),'swoldier-v3-fail-'));const path=join(dir,'proof.sqlite3');
    const db=new DatabaseSync(path);t.after(()=>{db.close();removeFixture(dir);});
    db.exec(sql.schema);sql.schemaV2.forEach(q=>db.exec(q));
    db.exec("INSERT INTO proof_rests_v2 VALUES('old','rest','set',1020,1005); PRAGMA user_version=2; CREATE TRIGGER fail_ack BEFORE UPDATE ON proof_rests_v2 BEGIN SELECT RAISE(ABORT,'injected'); END");
    assert.throws(()=>migrate(db),/injected/);
    assert.equal(db.prepare('PRAGMA user_version').get().user_version,2);
    assert.equal(db.prepare('PRAGMA table_info(proof_rests_v2)').all().some(c=>c.name==='continued_at'),false);
    assert.equal(db.prepare('SELECT skipped_at FROM proof_rests_v2').get().skipped_at,1005);
    db.exec('DROP TRIGGER fail_ack');migrate(db);
    assert.equal(db.prepare('SELECT continued_at FROM proof_rests_v2').get().continued_at,1005);
  });

  for (const when of [1005,1020,1050]) test('Undo at '+when+' restores entered values without changing rest or other drafts', t => {
    const {db,path,initial}=fixture(t);
    act(db,ids(initial),'weight',999,5);act(db,ids(initial),'reps',999,1);
    let saved=act(db,ids(initial),'complete',1000);
    saved=act(db,ids(saved),'weight',1001,5); // Pre-existing later draft edit, preserved by Undo.
    const target=undoIDs(saved),before=read(db,when);
    const restored=act(db,target,'undo',when);
    assert.equal(restored.recordCount,0);assert.equal(restored.setID,initial.setID);
    assert.deepEqual(restored.sets[0],{...before.sets[0],completed:0,edit_revision:before.sets[0].edit_revision+1});
    assert.deepEqual(restored.sets.slice(1),before.sets.slice(1));
    assert.deepEqual([restored.restID,restored.restSetID,restored.deadline,restored.skippedAt,restored.continuedAt,restored.restState,restored.remaining],
      [before.restID,before.restSetID,before.deadline,before.skippedAt,before.continuedAt,before.restState,before.remaining]);
    assert.equal(restored.undoneAt,when);assert.equal(restored.awaitingContinue,true);
    const reopen=open(path);try {assert.deepEqual(read(reopen,when),restored);}finally{reopen.close();}
    const duplicate=act(db,target,'undo',when+1);
    assert.equal(duplicate.undoneAt,when);assert.equal(duplicate.deadline,restored.deadline);
    assert.deepEqual(duplicate.sets,restored.sets);assert.equal(duplicate.continuedAt,null);
    const oldContinue=act(db,ids(saved),'continueRest',when);assert.equal(oldContinue.awaitingContinue,true);
    const continued=act(db,ids(restored),'continueRest',when);
    assert.equal(continued.setID,initial.setID);assert.equal(continued.awaitingContinue,false);
    assert.equal(continued.skippedAt,when < 1020 ? when:null);
    assert.equal(continued.deadline,1020);assert.deepEqual(continued.sets,restored.sets);
    const reopenAfter=open(path);try{assert.deepEqual(read(reopenAfter,when),continued);}finally{reopenAfter.close();}
  });
  test('re-completion gets a fresh rest ID; old Undo and Complete cannot affect it', t => {
    const {db,initial}=fixture(t);
    const first=act(db,ids(initial),'complete',1000),oldUndo=undoIDs(first);
    let s=act(db,oldUndo,'undo',1001);
    s=act(db,ids(s),'complete',1002);assert.equal(s.recordCount,0);assert.equal(s.deadline,1020);
    s=act(db,ids(s),'continueRest',1021);
    s=act(db,ids(s),'reps',1022,1);const recomplete=ids(s);
    s=act(db,recomplete,'complete',1023);const second=s;
    assert.notEqual(s.restID,first.restID);assert.equal(s.deadline,1043);
    assert.equal(s.recordCount,1);assert.equal(s.undoneAt,null);assert.equal(s.continuedAt,null);
    assert.deepEqual([s.sets[0].pounds,s.sets[0].reps,s.sets[0].planned_reps],[40,9,8]);
    assert.deepEqual(act(db,oldUndo,'undo',1023),second);
    assert.deepEqual(act(db,ids(first),'continueRest',1023),second);
    s=act(db,recomplete,'complete',1024);
    assert.equal(s.recordCount,1);assert.equal(s.deadline,1043);assert.equal(s.restID,second.restID);
    assert.equal(s.sets[0].completion_attempts,second.sets[0].completion_attempts+1);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM proof_rests_v2').get().n,1);
    assert.equal(act(db,undoIDs(second),'undo',1025).recordCount,0); // Only this new completion can now be undone.
  });
  test('Undo rejects other sessions/sets/rests and already acknowledged rest', t => {
    const {db,initial}=fixture(t);const saved=act(db,ids(initial),'complete');const target=undoIDs(saved);
    for(const wrong of [{...target,sessionID:'old'},{...target,restID:'old'},ids(saved)]) {
      assert.deepEqual(act(db,wrong,'undo',1000),saved);
    }
    const dismissed=act(db,ids(saved),'continueRest',1000);
    assert.deepEqual(act(db,target,'undo',1001),dismissed);
    const next=act(db,ids(dismissed),'complete',1002);
    assert.deepEqual(act(db,target,'undo',1002),next);
  });
  test('final-set Undo preserves earlier actuals and later returns the final draft, not finished state', t => {
    const {db,initial}=fixture(t);let s=initial;
    for(let n=0;n<3;n++) {
      if(n) s=act(db,ids(s),'continueRest',1000+n*30);
      s=act(db,ids(s),'complete',1000+n*30);
    }
    const saved=s,earlier=s.sets.slice(0,2);
    s=act(db,undoIDs(saved),'undo',1090);
    assert.equal(s.plannedSetsRecorded,false);assert.equal(s.recordCount,2);assert.equal(current(s).ordinal,3);
    assert.equal(s.deadline,1080);assert.equal(s.awaitingContinue,true);assert.equal(s.remaining,0);
    assert.deepEqual(s.sets.slice(0,2),earlier);assert.equal(s.sets.length,3);
    s=act(db,ids(s),'continueRest',1091);assert.equal(s.plannedSetsRecorded,false);assert.equal(current(s).ordinal,3);
    s=act(db,ids(s),'reps',1092,1);s=act(db,ids(s),'complete',1093);
    assert.equal(s.recordCount,3);assert.equal(s.deadline,1113);assert.notEqual(s.restID,saved.restID);
    assert.deepEqual(s.sets.slice(0,2),earlier);assert.equal(s.sets[2].reps,11);
    assert.equal(s.sets.length,3);assert.equal('finished' in s,false);
    assert.deepEqual(act(db,undoIDs(saved),'undo',1093),s);
  });
  test('Undo marker failure rolls the completed record back; exact retry remains safe', t => {
    const {db,initial}=fixture(t);const saved=act(db,ids(initial),'complete');const target=undoIDs(saved);
    db.exec("CREATE TRIGGER fail_undo BEFORE UPDATE OF undone_at ON proof_rests_v2 BEGIN SELECT RAISE(ABORT,'injected'); END");
    assert.throws(()=>act(db,target,'undo',1003),/injected/);assert.deepEqual(read(db),saved);
    db.exec('DROP TRIGGER fail_undo');const restored=act(db,target,'undo',1003);
    assert.equal(restored.recordCount,0);assert.equal(restored.undoneAt,1003);assert.equal(restored.deadline,1020);
    assert.equal(restored.sets[0].completion_attempts,1);
  });
  test('Undo COMMIT failure rolls back both writes before success; retry commits once', t => {
    const {db,path,initial}=fixture(t);const saved=act(db,ids(initial),'complete');const target=undoIDs(saved);
    const reader=open(path);
    try {
      reader.exec('BEGIN');reader.prepare('SELECT * FROM proof_sets_v5').all();db.exec('PRAGMA busy_timeout=10');
      assert.throws(()=>act(db,target,'undo',1003),/locked/);reader.exec('ROLLBACK');
      assert.deepEqual(read(db),saved);const undone=act(db,target,'undo',1004);
      assert.equal(undone.recordCount,0);assert.equal(undone.undoneAt,1004);assert.equal(undone.deadline,1020);
    } finally{reader.close();}
  });
  test('failed re-completion rest replacement preserves restored draft and acknowledged old deadline', t => {
    const {db,initial}=fixture(t);let s=act(db,ids(initial),'complete');s=act(db,undoIDs(s),'undo',1001);
    s=act(db,ids(s),'continueRest',1002);const before=s;
    db.exec("CREATE TRIGGER fail_replace BEFORE UPDATE OF rest_id ON proof_rests_v2 BEGIN SELECT RAISE(ABORT,'injected'); END");
    assert.throws(()=>act(db,ids(before),'complete',1003),/injected/);assert.deepEqual(read(db,1002),before);
    db.exec('DROP TRIGGER fail_replace');s=act(db,ids(before),'complete',1004);
    assert.equal(s.recordCount,1);assert.equal(s.deadline,1024);assert.notEqual(s.restID,before.restID);
    assert.equal(s.sets[0].completion_attempts,before.sets[0].completion_attempts+1);
  });
  for(const [label,deadline,skipped,continued] of [
    ['active',1020,null,null],['expired',980,null,null],['skipped',1020,990,990],['dismissed',980,null,990]
  ]) test('v3 '+label+' migration adds Undo metadata without altering installed data', t => {
    const dir=mkdtempSync(join(tmpdir(),'swoldier-v4-'));const path=join(dir,'proof.sqlite3');
    const old=new DatabaseSync(path);old.exec(sql.schema);sql.schemaV2.forEach(q=>old.exec(q));sql.migrationsV3.forEach(q=>old.exec(q));
    run(old,legacyStartSession,{sessionID:'installed'});run(old,legacyStartSets,{sessionID:'installed'});
    old.exec("UPDATE proof_sets_v2 SET pounds=45,reps=9,completed=1,completion_attempts=6 WHERE ordinal=1; UPDATE proof_sets_v2 SET pounds=55,reps=7 WHERE ordinal=2");
    old.prepare('INSERT INTO proof_rests_v2 VALUES(?,?,?,?,?,?)').run('installed','installed:set:1:rest','installed:set:1',deadline,skipped,continued);
    old.exec("UPDATE proof_session_v2 SET active_rest_id='installed:set:1:rest'; PRAGMA user_version=3");
    const oldSets=old.prepare('SELECT * FROM proof_sets_v2 ORDER BY ordinal').all();old.close();
    const db=open(path);t.after(()=>{db.close();removeFixture(dir);});const s=read(db);
    assert.equal(s.undoneAt,null);assert.equal(s.restSetID,'installed:set:1');assert.equal(s.restID,'installed:set:1:rest');
    assert.deepEqual([s.deadline,s.skippedAt,s.continuedAt],[deadline,skipped,continued]);
    assert.deepEqual(db.prepare('SELECT * FROM proof_sets_v2 ORDER BY ordinal').all(),oldSets);
    assert.equal(db.prepare('PRAGMA user_version').get().user_version,8);migrate(db);assert.deepEqual(read(db),s);
    const undone=act(db,undoIDs(s),'undo');
    if(continued==null) {
      assert.equal(undone.recordCount,0);assert.equal(undone.deadline,deadline);
      let again=act(db,ids(undone),'continueRest');again=act(db,ids(again),'complete',1001);
      assert.equal(again.recordCount,1);assert.notEqual(again.restID,s.restID);assert.equal(again.deadline,1021);
    } else assert.deepEqual(undone,s);
  });
  test('v4 migration COMMIT failure leaves version and schema intact; retry succeeds', t => {
    const dir=mkdtempSync(join(tmpdir(),'swoldier-v4-fail-'));const path=join(dir,'proof.sqlite3');
    const db=new DatabaseSync(path);db.exec(sql.schema);sql.schemaV2.forEach(q=>db.exec(q));sql.migrationsV3.forEach(q=>db.exec(q));db.exec('PRAGMA user_version=3');
    const reader=new DatabaseSync(path);t.after(()=>{reader.close();db.close();removeFixture(dir);});
    reader.exec('BEGIN');reader.prepare('SELECT * FROM proof_rests_v2').all();db.exec('PRAGMA busy_timeout=10');
    assert.throws(()=>migrate(db),/locked/);reader.exec('ROLLBACK');
    assert.equal(db.prepare('PRAGMA user_version').get().user_version,3);
    assert.equal(db.prepare('PRAGMA table_info(proof_rests_v2)').all().some(c=>c.name==='undone_at'),false);
    migrate(db);assert.equal(db.prepare('PRAGMA user_version').get().user_version,8);
    assert.equal(db.prepare('PRAGMA table_info(proof_rests_v2)').all().some(c=>c.name==='undone_at'),true);
  });

  test('overlapping Undo requests commit one restoration and no Complete counts', async t => {
    const {db,path,initial}=fixture(t);const saved=act(db,ids(initial),'complete');
    await Promise.all([1,2].map(() => new Promise((resolve,reject)=>{
      const w=new Worker(__filename,{workerData:{path,ids:undoIDs(saved),action:'undo',now:1004}});
      w.once('error',reject);w.once('exit',code=>code?reject(Error('Worker failed')):resolve());
    })));
    const restored=read(db,1004);assert.equal(restored.recordCount,0);assert.equal(restored.undoneAt,1004);
    assert.equal(restored.deadline,1020);assert.equal(restored.continuedAt,null);
    assert.equal(restored.sets[0].completion_attempts,1);assert.deepEqual(restored.sets.slice(1),saved.sets.slice(1));
  });

  test('undone rest edits persist without Continue and preserve rest, plans and later drafts', t => {
    const {db,path,initial}=fixture(t);
    let saved=act(db,ids(initial),'complete',1000);
    saved=act(db,ids(saved),'weight',1001,5); // Retain an independently edited later draft.
    const undone=act(db,undoIDs(saved),'undo',1002);
    let edited=act(db,ids(undone),'weight',1003,5);
    edited=act(db,ids(edited),'reps',1004,1);
    assert.deepEqual(edited.sets[0],{...undone.sets[0],pounds:45,reps:9,edit_revision:undone.sets[0].edit_revision+2});
    assert.deepEqual(edited.sets.slice(1),saved.sets.slice(1));
    for(const k of ['restID','deadline','continuedAt','skippedAt','undoneAt','recordCount']) assert.equal(edited[k],undone[k]);
    const reopened=open(path);
    try {migrate(reopened);assert.deepEqual(read(reopened,1004),edited);}finally{reopened.close();}
    const continued=act(db,ids(edited),'continueRest',1005);
    assert.deepEqual(continued.sets,edited.sets);assert.equal(continued.deadline,1020);
    assert.equal(continued.skippedAt,1005);assert.equal(continued.continuedAt,1005);
    const savedAgain=act(db,ids(continued),'complete',1006);
    assert.equal(savedAgain.recordCount,1);assert.equal(savedAgain.deadline,1026);
    assert.deepEqual([savedAgain.sets[0].pounds,savedAgain.sets[0].reps,savedAgain.sets[0].planned_pounds,savedAgain.sets[0].planned_reps],[45,9,40,8]);
  });
  for(const when of [1019.999,1020,1020.001]) test('undone Complete checks saved deadline at '+when+' without Continue', t => {
    const {db,initial}=fixture(t);
    const saved=act(db,ids(initial),'complete',1000);
    let draft=act(db,undoIDs(saved),'undo',1001);
    draft=act(db,ids(draft),'reps',1002,1);
    const result=act(db,ids(draft),'complete',when);
    assert.equal(result.sets[0].completion_attempts,2);
    assert.deepEqual(result.sets.slice(1),draft.sets.slice(1));
    if(when<1020) {
      assert.equal(result.recordCount,0);assert.equal(result.restID,draft.restID);
      assert.equal(result.deadline,1020);assert.equal(result.continuedAt,null);
      assert.equal(result.undoneAt,1001);assert.equal(result.sets[0].reps,9);
    } else {
      assert.equal(result.recordCount,1);assert.notEqual(result.restID,draft.restID);
      assert.equal(result.deadline,when+20);assert.equal(result.continuedAt,null);
      assert.equal(result.skippedAt,null);assert.equal(result.undoneAt,null);
      assert.deepEqual([result.sets[0].pounds,result.sets[0].reps,result.sets[0].planned_reps],[40,9,8]);
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM proof_rests_v2').get().n,1);
    }
  });
  test('expired undone draft survives reopening; old exact actions cannot affect its re-completion', t => {
    const {db,path,initial}=fixture(t);const first=act(db,ids(initial),'complete',1000);
    let draft=act(db,undoIDs(first),'undo',1001);draft=act(db,ids(draft),'weight',1002,5);
    const original=ids(draft),reopen=open(path);let second;
    try {
      const restored=read(reopen,1030);assert.equal(restored.continuedAt,null);assert.equal(restored.deadline,1020);
      assert.deepEqual(restored.sets,draft.sets);
      second=act(reopen,original,'complete',1030);
    }finally{reopen.close();}
    for(const action of ['undo','continueRest','skip','weight','reps']) {
      assert.deepEqual(act(db,original,action,1030,1),second);
    }
    const repeated=act(db,original,'complete',1030);
    assert.deepEqual(repeated,{...second,sets:second.sets.map((r,i)=>i ? r : {...r,completion_attempts:r.completion_attempts+1}),allSets:second.allSets.map((r,i)=>i ? r : {...r,completion_attempts:r.completion_attempts+1})});
    // Even after Undo of the newer completion, an older retry cannot save that draft.
    const newerDraft=act(db,undoIDs(second),'undo',1031);
    const oldRetry=act(db,original,'complete',1100);
    assert.equal(oldRetry.recordCount,0);assert.equal(oldRetry.restID,newerDraft.restID);
    assert.equal(oldRetry.deadline,1050);assert.equal(oldRetry.continuedAt,null);
    assert.equal(oldRetry.sets[0].pounds,45);
    assert.equal(act(db,ids(newerDraft),'complete',1100).recordCount,1);
  });
  test('final undone draft can be edited and re-completed after expiry without Continue', t => {
    const {db,initial}=fixture(t);let s=initial;
    for(let n=0;n<3;n++) {
      if(n) s=act(db,ids(s),'continueRest',1000+n*30);
      s=act(db,ids(s),'complete',1000+n*30);
    }
    const saved=s,earlier=s.sets.slice(0,2);
    s=act(db,undoIDs(s),'undo',1070);s=act(db,ids(s),'reps',1071,1);
    assert.equal(s.plannedSetsRecorded,false);assert.equal(s.continuedAt,null);assert.equal(s.deadline,1080);
    s=act(db,ids(s),'complete',1080);
    assert.equal(s.recordCount,3);assert.equal(s.sets.length,3);assert.equal(s.plannedSetsRecorded,true);
    assert.deepEqual(s.sets.slice(0,2),earlier);
    assert.deepEqual([s.sets[2].pounds,s.sets[2].reps,s.sets[2].planned_reps],[45,11,10]);
    assert.equal(s.deadline,1100);assert.notEqual(s.restID,saved.restID);
    assert.equal(s.awaitingContinue,true);assert.equal('finished' in s,false);
  });
  test('expired unacknowledged re-completion failure preserves draft for exact retry', t => {
    const {db,initial}=fixture(t);let s=act(db,ids(initial),'complete');
    s=act(db,undoIDs(s),'undo',1001);s=act(db,ids(s),'reps',1002,1);
    const before=read(db,1020),target=ids(before);
    db.exec("CREATE TRIGGER fail_recomplete BEFORE UPDATE OF rest_id ON proof_rests_v2 BEGIN SELECT RAISE(ABORT,'injected'); END");
    assert.throws(()=>act(db,target,'complete',1020),/injected/);
    assert.deepEqual(read(db,1020),before);
    db.exec('DROP TRIGGER fail_recomplete');const retried=act(db,target,'complete',1021);
    assert.equal(retried.recordCount,1);assert.equal(retried.sets[0].reps,9);
    assert.equal(retried.sets[0].completion_attempts,2);assert.equal(retried.deadline,1041);
  });

  test('fresh fixture has exactly two distinct exercises; ordinary start never appends',t=>{
    const {db,path,initial}=fixture(t);
    assert.equal(initial.exercises.length,2);assert.equal(initial.allSets.length,5);
    const second=initial.allSets.filter(r=>r.exercise_id!==initial.exerciseID);
    assert.deepEqual(second.map(r=>[r.pounds,r.reps]),[[15,12],[20,10]]);
    assert.deepEqual(start(db),initial);const reopen=open(path);
    try{assert.deepEqual(start(reopen),initial);}finally{reopen.close();}
  });
  test('all final actions require every set completed and final Continue, even after expiry',t=>{
    const {db,initial}=fixture(t);
    for(const action of ['addSet','nextExercise','finishWorkout'])assert.deepEqual(act(db,ids(initial),action,1000),initial);
    const pending=finishActive(db,initial);const expired=read(db,2200);
    for(const action of ['addSet','nextExercise','finishWorkout'])assert.deepEqual(act(db,ids(pending),action,2200),expired);
    assert.equal(expired.finishedAt,null);assert.equal(expired.exercises[0].finished_at,null);
    const ready=act(db,ids(pending),'continueRest',2200);
    assert.deepEqual(act(db,ids(ready),'finishWorkout',2200),ready); // Exercise B still exists.
    for(const bad of [{...ids(ready),sessionID:'old'},{...ids(ready),setID:initial.setID},{...ids(ready),restID:'none'}])
      for(const action of ['addSet','nextExercise','finishWorkout'])assert.deepEqual(act(db,bad,action,2200),ready);
  });
  test('Add Set copies current exercise last actual values, not plans, without rest or completion',t=>{
    const {db,initial}=fixture(t);let s=initial;
    for(let n=0;n<2;n++){s=act(db,ids(s),'complete',2000+n*30);s=act(db,ids(s),'continueRest',2001+n*30);}
    s=act(db,ids(s),'weight',2060,5);s=act(db,ids(s),'reps',2061,1);
    s=act(db,ids(s),'complete',2062);s=act(db,ids(s),'continueRest',2063);const before=s,old=ids(s);
    s=act(db,old,'addSet',2064);
    assert.equal(s.sets.length,4);assert.equal(s.recordCount,3);assert.equal(s.finishedAt,null);
    assert.deepEqual(s.sets.slice(0,3),before.sets);assert.deepEqual(s.allSets.filter(r=>r.exercise_id!==s.exerciseID),before.allSets.filter(r=>r.exercise_id!==s.exerciseID));
    assert.deepEqual([current(s).pounds,current(s).reps,current(s).planned_pounds,current(s).planned_reps,current(s).completed,current(s).is_added,current(s).completion_attempts],[50,11,null,null,0,1,0]);
    for(const k of ['restID','deadline','skippedAt','continuedAt'])assert.equal(s[k],before[k]);
    for(const action of ['addSet','nextExercise','finishWorkout'])assert.deepEqual(act(db,old,action,2064),s);
    s=act(db,ids(s),'complete',2065);assert.notEqual(s.restID,before.restID);
    s=act(db,ids(s),'continueRest',2066);const secondReady=s;
    assert.deepEqual(act(db,old,'addSet',2066),secondReady);
    s=act(db,ids(s),'addSet',2067);assert.equal(s.sets.length,5);
    assert.deepEqual([current(s).pounds,current(s).reps],[50,11]);assert.equal(s.sets.filter(r=>!r.is_added).length,3);
  });
  test('added draft Undo preserves values/deadline and can re-complete at expiry without Continue',t=>{
    const {db,path,initial}=fixture(t);let s=finishActive(db,initial);
    s=act(db,ids(s),'continueRest',2200);s=act(db,ids(s),'addSet',2201);s=act(db,ids(s),'reps',2202,1);
    const draft=s;s=act(db,ids(s),'complete',2203);const saved=s,old=undoIDs(s);
    s=act(db,old,'undo',2204);assert.equal(current(s).set_id,draft.setID);assert.equal(current(s).reps,11);
    assert.equal(s.recordCount,3);assert.equal(s.deadline,2223);assert.equal(s.continuedAt,null);
    s=act(db,ids(s),'complete',2205);assert.equal(s.recordCount,3);
    s=act(db,ids(s),'weight',2206,5);const reopen=open(path);
    try{assert.deepEqual(read(reopen,2206),s);}finally{reopen.close();}
    s=act(db,ids(s),'complete',2223);assert.equal(s.recordCount,4);assert.notEqual(s.restID,saved.restID);
    assert.deepEqual([s.sets[3].pounds,s.sets[3].reps,s.sets[3].is_added,s.sets[3].planned_reps],[50,11,1,null]);
    assert.deepEqual(act(db,old,'undo',2223),s);assert.deepEqual(s.sets.slice(0,3),draft.sets.slice(0,3));
  });
  test('Next Exercise commits once, restores independent defaults and freezes previous exercise history',t=>{
    const {db,path,initial}=fixture(t);let s=finishActive(db,initial);s=act(db,ids(s),'continueRest',2200);
    const old=ids(s),records=s.sets;s=act(db,old,'nextExercise',2201);
    assert.notEqual(s.exerciseID,initial.exerciseID);assert.equal(s.restID,'none');assert.equal(s.deadline,null);
    assert.deepEqual([current(s).pounds,current(s).reps],[15,12]);assert.equal(s.exercises[0].finished_at,2201);
    assert.deepEqual(s.allSets.filter(r=>r.exercise_id===initial.exerciseID),records);assert.equal(s.recordCount,3);
    for(const action of ['nextExercise','addSet','finishWorkout','undo','complete','continueRest','weight','reps'])assert.deepEqual(act(db,old,action,2201,1),s);
    const reopened=open(path);try{assert.deepEqual(read(reopened,2201),s);}finally{reopened.close();}
    s=act(db,ids(s),'complete',2202);assert.equal(s.deadline,2222);
    assert.deepEqual([current(s).pounds,current(s).reps],[20,10]);assert.equal(s.recordCount,4);
  });
  test('final exercise Add Set copies its own actuals and Finish Workout preserves all records once',t=>{
    const {db,path,initial}=fixture(t);let s=finishActive(db,initial);s=act(db,ids(s),'continueRest',2200);s=act(db,ids(s),'nextExercise',2201);
    s=finishActive(db,s,2300);assert.equal(s.recordCount,5);assert.equal(s.finishedAt,null);
    const expired=read(db,2400);assert.deepEqual(act(db,ids(s),'finishWorkout',2400),expired);
    s=act(db,ids(s),'continueRest',2400);assert.deepEqual(act(db,ids(s),'nextExercise',2400),s);
    s=act(db,ids(s),'addSet',2401);assert.deepEqual([current(s).pounds,current(s).reps],[20,10]);
    s=act(db,ids(s),'complete',2402);s=act(db,ids(s),'continueRest',2403);
    const before=s,target=ids(s);s=act(db,target,'finishWorkout',2404);
    assert.equal(s.finishedAt,2404);assert.equal(s.exercises[1].finished_at,2404);assert.equal(s.recordCount,6);
    assert.deepEqual(s.allSets,before.allSets);assert.equal(s.deadline,before.deadline);
    for(const action of ['finishWorkout','nextExercise','addSet','undo','complete','continueRest','weight','reps'])assert.deepEqual(act(db,target,action,2404,1),s);
    const reopen=open(path);try{assert.deepEqual(read(reopen,2404),s);assert.deepEqual(start(reopen),s);}finally{reopen.close();}
  });
  for(const winner of ['addSet','nextExercise'])test('competing Add/Next: '+winner+' wins without a partial second transition',t=>{
    const {db,initial}=fixture(t);let s=finishActive(db,initial);s=act(db,ids(s),'continueRest',2200);const target=ids(s);
    const won=act(db,target,winner,2201);const lost=act(db,target,winner==='addSet'?'nextExercise':'addSet',2201);
    assert.deepEqual(lost,won);
  });
  test('concurrent Add Set delivery creates just one draft',async t=>{
    const {db,path,initial}=fixture(t);let s=finishActive(db,initial);s=act(db,ids(s),'continueRest',2200);
    await Promise.all([1,2].map(()=>new Promise((resolve,reject)=>{
      const w=new Worker(__filename,{workerData:{path,ids:ids(s),action:'addSet',now:2201}});
      w.once('error',reject);w.once('exit',code=>code?reject(Error('Worker failed')):resolve());
    })));
    const result=read(db,2201);assert.equal(result.sets.length,4);assert.equal(result.recordCount,3);assert.equal(result.sets.filter(r=>!r.completed).length,1);
  });
  for(const action of ['nextExercise','finishWorkout'])test(action+' second-write failure rolls back exercise finish; exact retry succeeds',t=>{
    const {db,initial}=fixture(t);let s=finishActive(db,initial);s=act(db,ids(s),'continueRest',2200);
    if(action==='finishWorkout'){s=act(db,ids(s),'nextExercise',2201);s=finishActive(db,s,2300);s=act(db,ids(s),'continueRest',2400);}
    const before=read(db,2500),target=ids(s),column=action==='nextExercise'?'active_exercise_id':'finished_at';
    db.exec(`CREATE TRIGGER fail_transition BEFORE UPDATE OF ${column} ON proof_session_v2 BEGIN SELECT RAISE(ABORT,'injected'); END`);
    assert.throws(()=>act(db,target,action,2500),/injected/);assert.deepEqual(read(db,2500),before);
    db.exec('DROP TRIGGER fail_transition');const retry=act(db,target,action,2501);
    assert.equal(retry.exercises.find(e=>e.exercise_id===before.exerciseID).finished_at,2501);
  });
  test('Add Set COMMIT failure exposes no draft and exact retry appends once',t=>{
    const {db,path,initial}=fixture(t);let s=finishActive(db,initial);s=act(db,ids(s),'continueRest',2200);
    const reader=open(path);try{
      reader.exec('BEGIN');reader.prepare('SELECT * FROM proof_sets_v5').all();db.exec('PRAGMA busy_timeout=10');
      assert.throws(()=>act(db,ids(s),'addSet',2201),/locked/);reader.exec('ROLLBACK');assert.deepEqual(read(db,2200),s);
      const retry=act(db,ids(s),'addSet',2201);assert.equal(retry.sets.length,4);assert.equal(retry.recordCount,3);
    }finally{reader.close();}
  });
  for(const [label,skipped,continued,undone] of [['active',null,null,null],['expired',null,null,null],['skipped',1001,1001,null],['undone',null,null,1001]])test('installed v4 '+label+' remains one exercise with exact records/rest, even after start',t=>{
    const dir=mkdtempSync(join(tmpdir(),'swoldier-v5-')),path=join(dir,'proof.sqlite3');
    const old=new DatabaseSync(path);old.exec(sql.schema);sql.schemaV2.forEach(q=>old.exec(q));sql.migrationsV3.forEach(q=>old.exec(q));sql.migrationsV4.forEach(q=>old.exec(q));
    run(old,legacyStartSession,{sessionID:'installed'});run(old,legacyStartSets,{sessionID:'installed'});
    old.exec(`UPDATE proof_sets_v2 SET pounds=55,reps=11,completed=${undone==null?1:0},completion_attempts=7 WHERE ordinal=1`);
    old.prepare('INSERT INTO proof_rests_v2 VALUES(?,?,?,?,?,?,?)').run('installed','original-rest','installed:set:1',label==='expired'?980:1020,skipped,continued,undone);
    old.exec("UPDATE proof_session_v2 SET active_rest_id='original-rest'; PRAGMA user_version=4");
    const rows=old.prepare('SELECT * FROM proof_sets_v2 ORDER BY ordinal').all();old.close();
    const db=open(path);t.after(()=>{db.close();removeFixture(dir);});let s=read(db,1000);
    assert.equal(s.exercises.length,1);assert.equal(s.allSets.length,3);assert.equal(s.restID,'original-rest');
    assert.deepEqual([s.deadline,s.skippedAt,s.continuedAt,s.undoneAt],[label==='expired'?980:1020,skipped,continued,undone]);
    const copied=db.prepare('SELECT * FROM proof_sets_v5 ORDER BY ordinal').all();
    for(let i=0;i<rows.length;i++)for(const [k,v] of Object.entries(rows[i]))assert.equal(copied[i][k],v);
    assert.deepEqual(db.prepare('SELECT * FROM proof_sets_v2 ORDER BY ordinal').all(),rows);
    assert.deepEqual(start(db),s);migrate(db);assert.deepEqual(read(db),s);
    s=finishActive(db,s,2000);s=act(db,ids(s),'continueRest',2200);
    assert.deepEqual(act(db,ids(s),'nextExercise',2200),s);assert.equal(act(db,ids(s),'finishWorkout',2201).finishedAt,2201);
    reset(db);assert.equal(start(db).exercises.length,2);
  });
  test('v5 migration failure rolls back copied table and metadata; retry preserves v4 rows',t=>{
    const dir=mkdtempSync(join(tmpdir(),'swoldier-v5-rollback-')),path=join(dir,'proof.sqlite3');const db=new DatabaseSync(path);
    t.after(()=>{db.close();removeFixture(dir);});db.exec(sql.schema);sql.schemaV2.forEach(q=>db.exec(q));sql.migrationsV3.forEach(q=>db.exec(q));sql.migrationsV4.forEach(q=>db.exec(q));
    run(db,legacyStartSession,{sessionID:'installed'});run(db,legacyStartSets,{sessionID:'installed'});
    db.exec("PRAGMA user_version=4; CREATE TRIGGER fail_v5 BEFORE UPDATE ON proof_session_v2 BEGIN SELECT RAISE(ABORT,'injected'); END");
    assert.throws(()=>migrate(db),/injected/);assert.equal(db.prepare('PRAGMA user_version').get().user_version,4);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name='proof_sets_v5'").get().n,0);
    assert.equal(db.prepare('PRAGMA table_info(proof_session_v2)').all().some(c=>c.name==='active_exercise_id'),false);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM proof_sets_v2').get().n,3);
    db.exec('DROP TRIGGER fail_v5');migrate(db);assert.equal(read(db).exercises.length,1);
  });

  for(const winner of ['addSet','finishWorkout'])test('final Add/Finish competition: '+winner+' serializes safely',t=>{
    const {db,initial}=fixture(t);let s=finishActive(db,initial);s=act(db,ids(s),'continueRest',2200);s=act(db,ids(s),'nextExercise',2201);
    s=finishActive(db,s,2300);s=act(db,ids(s),'continueRest',2400);const target=ids(s);
    const won=act(db,target,winner,2401);
    assert.deepEqual(act(db,target,winner==='addSet'?'finishWorkout':'addSet',2401),won);
  });
  test('concurrent Next Exercise cannot skip or finish the next exercise',async t=>{
    const {db,path,initial}=fixture(t);let s=finishActive(db,initial);s=act(db,ids(s),'continueRest',2200);
    await Promise.all([1,2].map(()=>new Promise((resolve,reject)=>{
      const w=new Worker(__filename,{workerData:{path,ids:ids(s),action:'nextExercise',now:2201}});
      w.once('error',reject);w.once('exit',code=>code?reject(Error('Worker failed')):resolve());
    })));
    const result=read(db,2201);assert.equal(result.exerciseID,result.exercises[1].exercise_id);
    assert.equal(result.exercises[0].finished_at,2201);assert.equal(result.exercises[1].finished_at,null);
    assert.equal(result.finishedAt,null);assert.equal(result.recordCount,3);assert.deepEqual([current(result).pounds,current(result).reps],[15,12]);
  });


  test('saved snapshot keeps order/name/identity/plans/rest independent of subsequent source edits',t=>{
    const {db,seed,initial}=routineFixture(t);seed.name='Changed';seed.revision++;seed.exercises.reverse();seed.exercises[0].name='Renamed';seed.exercises[0].restSeconds=999;
    assert.deepEqual(read(db),initial);
    assert.deepEqual(initial.exercises.map(e=>[e.name,e.source_exercise_id,e.track_rest,e.rest_seconds]),[['Fictional decimal press','stable-a',1,60],['Fictional reps only','stable-b',0,null]]);
    assert.deepEqual(initial.allSets.map(x=>[x.planned_pounds,x.planned_reps,x.pounds,x.reps]),[[42.25,8,42.25,8],[null,12,null,12]]);
    const original=JSON.parse(db.prepare('SELECT source_snapshot FROM proof_workouts_v6').get().source_snapshot);assert.equal(original.name,'Fictional saved routine');assert.equal(original.revision,1);
    assert.notEqual(initial.exerciseID,'stable-a');assert.equal(new Set(initial.allSets.map(x=>x.set_id)).size,2);
  });
  test('Start retry returns its original session even after finish and never reloads edited routine',t=>{
    const {db}=fixture(t);reset(db);const seed=routineSeed(),request=randomUUID();let s=startRoutine(db,seed,request);
    assert.deepEqual(startRoutine(db,seed,request,()=>{throw Error('must not reload');}),s);
    assert.throws(()=>startRoutine(db,seed),/unfinished/);assert.deepEqual(read(db),s);
    s=finishAll(db,s);assert.equal(startRoutine(db,seed,request).sessionID,s.sessionID);
    const before=read(db);assert.throws(()=>startRoutine(db,seed,randomUUID(),()=>({...seed,revision:2})),/stale routine/);assert.deepEqual(read(db),before);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM proof_workouts_v6').get().n,1);
  });
  test('unfinished fixture cannot be silently replaced by a routine Start',t=>{
    const {db,initial}=fixture(t);act(db,ids(initial),'complete');const before=read(db);
    assert.throws(()=>startRoutine(db,routineSeed()),/unfinished/);assert.deepEqual(read(db),before);
  });
  test('new routine preserves completed history; older requests/actions and reset cannot change it',t=>{
    const {db,seed,initial}=routineFixture(t);const old=finishAll(db,initial);const prior=db.prepare('SELECT request_id FROM proof_workouts_v6 WHERE session_id=?').get(old.sessionID).request_id;
    const records=all(db,sql.readSets,{sessionID:old.sessionID}),fresh=startRoutine(db,seed);
    assert.notEqual(fresh.sessionID,old.sessionID);assert.deepEqual(all(db,sql.readSets,{sessionID:old.sessionID}),records);
    assert.ok(db.prepare('SELECT archived_state FROM proof_workouts_v6 WHERE session_id=?').get(old.sessionID).archived_state);
    assert.throws(()=>startRoutine(db,seed,prior),/earlier request/);assert.throws(()=>reset(db),/routine reset/);
    for(const action of ['complete','undo','continueRest','weight','reps','addSet','nextExercise','finishWorkout'])act(db,ids(old),action,3500,1);
    assert.deepEqual(read(db),fresh);assert.deepEqual(all(db,sql.readSets,{sessionID:old.sessionID}),records);
  });
  test('empty snapshot and injected Start failure preserve the previous finished session and retry',t=>{
    const {db,seed,initial}=routineFixture(t);const old=finishAll(db,initial),before=read(db);
    assert.throws(()=>startRoutine(db,{...seed,exercises:[]}),/empty routine/);
    db.exec("CREATE TRIGGER fail_snapshot BEFORE INSERT ON proof_sets_v5 BEGIN SELECT RAISE(ABORT,'snapshot failure'); END");
    const request=randomUUID();assert.throws(()=>startRoutine(db,seed,request),/snapshot failure/);assert.deepEqual(read(db),before);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM proof_workouts_v6').get().n,1);
    db.exec('DROP TRIGGER fail_snapshot');assert.notEqual(startRoutine(db,seed,request).sessionID,old.sessionID);
  });
  test('concurrent identical Start requests create exactly one snapshot',async t=>{
    const {db,path}=fixture(t);reset(db);const seed=routineSeed(),requestID=randomUUID();
    await Promise.all([1,2].map(()=>new Promise((resolve,reject)=>{
      const w=new Worker(__filename,{workerData:{path,action:'startRoutine',seed,requestID}});w.once('error',reject);w.once('exit',code=>code?reject(Error('worker failed')):resolve());
    })));
    assert.equal(db.prepare('SELECT COUNT(*) n FROM proof_workouts_v6').get().n,1);assert.equal(read(db).allSets.length,2);
  });
  test('blank minus stays blank; first plus uses 5/1; zero completes while plan stays blank',t=>{
    const seed=routineSeed({exercises:[{exerciseID:'blank',name:'Blank',trackRest:false,restSeconds:null,sets:[{pounds:null,reps:null}]}]});
    const {db,initial}=routineFixture(t,seed);let s=act(db,ids(initial),'weight',1000,-5);s=act(db,ids(s),'reps',1000,-1);
    assert.deepEqual([current(s).pounds,current(s).reps],[null,null]);s=act(db,ids(s),'complete');assert.equal(s.recordCount,0);assert.equal(s.awaitingContinue,false);
    s=act(db,ids(s),'weight',1000,5);s=act(db,ids(s),'reps',1000,1);assert.deepEqual([current(s).pounds,current(s).reps],[5,1]);
    s=act(db,ids(s),'weight',1000,-5);s=act(db,ids(s),'reps',1000,-1);assert.deepEqual([current(s).pounds,current(s).reps],[0,0]);
    s=act(db,ids(s),'complete');assert.equal(s.recordCount,1);assert.deepEqual([current(s).planned_pounds,current(s).planned_reps],[null,null]);
  });
  test('reps-only completion, Undo, re-completion and Add Set preserve blank pounds and zero reps',t=>{
    const seed=routineSeed({exercises:[{exerciseID:'body',name:'Reps only',trackRest:false,restSeconds:null,sets:[{pounds:null,reps:0}]}]});
    const {db,initial}=routineFixture(t,seed);let s=act(db,ids(initial),'complete');const old=undoIDs(s);
    assert.equal(s.recordCount,1);assert.equal(current(s).pounds,null);s=act(db,old,'undo');assert.equal(s.recordCount,0);assert.equal(s.awaitingContinue,true);
    s=act(db,ids(s),'complete',1001);assert.notEqual(s.restID,old.restID);assert.equal(s.recordCount,1);
    s=act(db,old,'undo',1002);assert.equal(s.recordCount,1);s=act(db,ids(s),'continueRest',1002);s=act(db,ids(s),'addSet',1002);
    assert.equal(current(s).pounds,null);assert.equal(current(s).reps,0);assert.equal(current(s).is_added,1);
  });
  test('Off completed reps-only Undo then minus keeps stored pounds NULL and all rest/draft metadata',t=>{
    const seed=routineSeed({exercises:[{exerciseID:'blank-minus',name:'Blank minus diagnostic',trackRest:false,restSeconds:null,sets:[{pounds:null,reps:12},{pounds:0,reps:12}]}]});
    const {db,path,initial}=routineFixture(t,seed);
    let s=act(db,ids(initial),'complete');s=act(db,undoIDs(s),'undo',1001);
    const before=structuredClone(s),restRows=db.prepare('SELECT * FROM proof_rests_v2').all();
    s=act(db,ids(s),'weight',1002,-5);assert.deepEqual(s,before);
    assert.equal(db.prepare('SELECT typeof(pounds) kind FROM proof_sets_v5 WHERE set_id=?').get(s.setID).kind,'null');
    assert.deepEqual(db.prepare('SELECT * FROM proof_rests_v2').all(),restRows);
    const reopened=open(path);try{assert.deepEqual(read(reopened,1002),before);}finally{reopened.close();}
    s=act(db,ids(s),'weight',1003,5);assert.equal(current(s).pounds,5);assert.equal(current(s).planned_pounds,null);
    assert.equal(s.recordCount,0);assert.equal(current(s).completion_attempts,1);
    assert.deepEqual(db.prepare('SELECT * FROM proof_rests_v2').all(),restRows);
  });
  test('native-style TEXT bindings keep fresh blank pounds/reps minus blank and direct plus 5/1',t=>{
    const seed=routineSeed({exercises:[{exerciseID:'blank-entry',name:'Blank entry diagnostic',trackRest:false,restSeconds:null,sets:[{pounds:null,reps:null}]}]});
    const {db,initial}=routineFixture(t,seed);
    assert.deepEqual(all(db,'SELECT typeof(:delta) kind',{delta:-5}),[{kind:'text'}]);
    let s=act(db,ids(initial),'weight',1000,-5);s=act(db,ids(s),'reps',1000,-1);assert.deepEqual(s,initial);
    const kinds=db.prepare('SELECT typeof(pounds) p,typeof(reps) r FROM proof_sets_v5').get();assert.equal(kinds.p,'null');assert.equal(kinds.r,'null');
    s=act(db,ids(s),'weight',1000,5);assert.equal(current(s).pounds,5);assert.equal(current(s).reps,null);
    s=act(db,ids(s),'reps',1000,1);assert.equal(current(s).reps,1);
    assert.deepEqual([current(s).planned_pounds,current(s).planned_reps],[null,null]);assert.equal(s.recordCount,0);assert.equal(s.awaitingContinue,false);
  });
  test('decimal editing, Undo, expiry re-completion, Add Set and reopen preserve actuals and targets',t=>{
    const {db,path,initial}=routineFixture(t);let s=act(db,ids(initial),'weight',1000,5);assert.equal(current(s).pounds,47.25);
    s=act(db,ids(s),'complete');const old=undoIDs(s),deadline=s.deadline;s=act(db,old,'undo');s=act(db,ids(s),'weight',1001,-5);
    assert.equal(current(s).pounds,42.25);assert.equal(s.deadline,deadline);s=act(db,ids(s),'complete',1002);assert.equal(s.recordCount,0);assert.equal(s.deadline,deadline);
    s=act(db,ids(s),'complete',1060);assert.equal(s.recordCount,1);assert.notEqual(s.restID,old.restID);assert.equal(s.deadline,1120);
    s=act(db,ids(s),'continueRest',1061);s=act(db,ids(s),'addSet',1061);assert.equal(current(s).pounds,42.25);assert.equal(current(s).planned_pounds,null);
    const reopened=open(path);try{assert.deepEqual(read(reopened,1061),s);}finally{reopened.close();}
  });
  for(const mode of ['off','zero','positive'])test('rest mode '+mode+' separates elapsed time from acknowledgement',t=>{
    const enabled=mode!=='off',seconds=mode==='positive'?60:0;
    const seed=routineSeed({exercises:[{exerciseID:'mode',name:mode,trackRest:enabled,restSeconds:enabled?seconds:null,sets:[{pounds:0,reps:0},{pounds:null,reps:8}]}]});
    const {db,initial}=routineFixture(t,seed);let s=act(db,ids(initial),'complete');assert.equal(s.awaitingContinue,true);
    assert.equal(s.deadline,enabled?1000+seconds:null);assert.equal(s.restState,enabled?(seconds?'running':'expired'):'disabled');
    s=act(db,ids(initial),'complete',1001);assert.equal(s.deadline,enabled?1000+seconds:null);assert.equal(s.recordCount,1);
    s=act(db,ids(s),'complete',2000);assert.equal(s.recordCount,1); // Normal next draft needs Continue even after expiry/off.
    const values=s.allSets.map(x=>[x.pounds,x.reps]);s=act(db,ids(s),'continueRest',2000);assert.equal(s.skippedAt,null);assert.equal(s.awaitingContinue,false);
    assert.deepEqual(s.allSets.map(x=>[x.pounds,x.reps]),values);s=act(db,ids(s),'complete',2001);assert.equal(s.recordCount,2);
  });
  for(const phase of ['active','acknowledged','undone'])test('v6 migration preserves installed v5 '+phase+' records and reruns safely',t=>{
    const dir=mkdtempSync(join(tmpdir(),'swoldier-v6-')),path=join(dir,'old.sqlite3');const db=new DatabaseSync(path);t.after(()=>{db.close();removeFixture(dir);});
    db.exec(sql.schema);[...sql.schemaV2,...sql.migrationsV3,...sql.migrationsV4,...sql.migrationsV5].forEach(q=>db.exec(q));
    const params={sessionID:'legacy'};run(db,sql.startSession,params);run(db,sql.startExercises,params);run(db,sql.startSets,params);
    db.exec("UPDATE proof_sets_v5 SET pounds=135,reps=10,completed=1,completion_attempts=2 WHERE ordinal=1 AND exercise_id='legacy:exercise:1'; INSERT INTO proof_rests_v2 VALUES('legacy','original-rest','legacy:exercise:1:set:1',1020,NULL,NULL,NULL); UPDATE proof_session_v2 SET active_rest_id='original-rest'; PRAGMA user_version=5");
    if(phase==='acknowledged')db.exec('UPDATE proof_rests_v2 SET continued_at=1021');
    if(phase==='undone')db.exec("UPDATE proof_rests_v2 SET undone_at=1005; UPDATE proof_sets_v5 SET completed=0 WHERE set_id='legacy:exercise:1:set:1'");
    const before=db.prepare('SELECT * FROM proof_sets_v5 ORDER BY set_id').all();migrate(db);assert.deepEqual(db.prepare('SELECT * FROM proof_sets_v5 ORDER BY set_id').all().map(r=>({...r})),before.map(r=>({...r,rir:null,skipped_at:null,skip_token:null,edit_revision:0})));
    const after=read(db);assert.equal(after.deadline,1020);assert.equal(after.restID,'original-rest');assert.equal(after.continuedAt,phase==='acknowledged'?1021:null);assert.equal(after.undoneAt,phase==='undone'?1005:null);
    migrate(db);assert.deepEqual(read(db),after);
  });

  test('v6 failure rolls table rebuild back and leaves the installed version retryable',t=>{
    const dir=mkdtempSync(join(tmpdir(),'swoldier-v6-failure-')),path=join(dir,'old.sqlite3'),db=new DatabaseSync(path);t.after(()=>{db.close();removeFixture(dir);});
    db.exec(sql.schema);[...sql.schemaV2,...sql.migrationsV3,...sql.migrationsV4,...sql.migrationsV5].forEach(q=>db.exec(q));
    run(db,sql.startSession,{sessionID:'old'});run(db,sql.startExercises,{sessionID:'old'});run(db,sql.startSets,{sessionID:'old'});db.exec('PRAGMA user_version=5');
    const before=db.prepare('SELECT * FROM proof_sets_v5').all();sql.migrationsV6.push('SELECT * FROM deliberate_missing_table');
    try{assert.throws(()=>migrate(db),/deliberate_missing_table/);}finally{sql.migrationsV6.pop();}
    assert.equal(db.prepare('PRAGMA user_version').get().user_version,5);assert.deepEqual(db.prepare('SELECT * FROM proof_sets_v5').all(),before);
    assert.equal(db.prepare('PRAGMA table_info(proof_rests_v2)').all().some(x=>x.name==='track_rest'),false);
    migrate(db);assert.equal(db.prepare('PRAGMA user_version').get().user_version,8);assert.deepEqual(db.prepare('SELECT * FROM proof_sets_v5').all().map(r=>({...r})),before.map(r=>({...r,rir:null,skipped_at:null,skip_token:null,edit_revision:0})));
  });
  test('completed installed fixture survives first routine Start with its original records',t=>{
    const {db,initial}=fixture(t);const old=finishAll(db,initial);const records=all(db,sql.readSets,{sessionID:old.sessionID});
    const fresh=startRoutine(db,routineSeed());assert.notEqual(old.sessionID,fresh.sessionID);assert.deepEqual(all(db,sql.readSets,{sessionID:old.sessionID}),records);
    assert.equal(db.prepare('SELECT COUNT(*) n FROM proof_workouts_v6').get().n,2);
    assert.equal(JSON.parse(db.prepare('SELECT archived_state FROM proof_workouts_v6 WHERE session_id=?').get(old.sessionID).archived_state).finishedAt,old.finishedAt);
  });
  test('snapshot keeps numeric exercise order beyond nine and accepts valid values beyond fixture limits',t=>{
    const seed=routineSeed({exercises:Array.from({length:11},(_,i)=>({exerciseID:'exercise-'+i,name:'Fictional '+i,trackRest:false,restSeconds:null,sets:[{pounds:250.25+i,reps:40+i}]}))});
    const {db,initial}=routineFixture(t,seed);assert.deepEqual(initial.allSets.map(x=>x.pounds),Array.from({length:11},(_,i)=>250.25+i));
    let s=act(db,ids(initial),'weight',1000,5);s=act(db,ids(s),'reps',1000,1);assert.deepEqual([current(s).pounds,current(s).reps],[255.25,41]);
    assert.deepEqual([current(s).planned_pounds,current(s).planned_reps],[250.25,40]);
  });
}


if (isMainThread) {
  test('RIR distinguishes blank and zero, clamps 0..10, clears and survives reopening',t=>{
    const {db,path,initial}=fixture(t);let s=initial;
    assert.equal(current(s).rir,null);
    s=act(db,ids(s),'rir',1000,-1);assert.equal(current(s).rir,null);
    s=act(db,ids(s),'rir',1000,1);assert.equal(current(s).rir,0);
    s=act(db,ids(s),'rir',1000,1);assert.equal(current(s).rir,1);
    s=act(db,ids(s),'rir',1000,-1);assert.equal(current(s).rir,0);
    s=act(db,ids(s),'rir',1000,-1);assert.equal(current(s).rir,0);
    for(let i=0;i<12;i++)s=act(db,ids(s),'rir',1000,1);
    assert.equal(current(s).rir,10);
    const reopened=open(path);try{assert.deepEqual(read(reopened),s);}finally{reopened.close();}
    const before=s;s=act(db,ids(s),'rir',1000,2);assert.deepEqual(s,before);
    s=act(db,ids(s),'clearRIR');assert.equal(current(s).rir,null);
    assert.equal(s.recordCount,0);assert.equal(current(s).completion_attempts,0);
    for(const value of [-1,11,1.5,'invalid'])assert.throws(()=>db.prepare('UPDATE proof_sets_v5 SET rir=? WHERE set_id=?').run(value,s.setID),/CHECK constraint/);
  });
  for(const mode of ['off','zero','positive'])test('RIR Complete/Undo/re-completion and Add Set preserve actuals in '+mode+' rest',t=>{
    const seed=routineSeed({exercises:[{exerciseID:'rir',name:'Fictional RIR',trackRest:mode!=='off',restSeconds:mode==='positive'?20:0,sets:[{pounds:42.5,reps:8}]}]});
    const {db,initial}=routineFixture(t,seed);let s=act(db,ids(initial),'rir',1000,1);
    s=act(db,ids(s),'rir',1000,1);
    s=act(db,ids(s),'complete',1000);const saved=s,old=undoIDs(s),deadline=s.deadline;
    assert.equal(current(s).rir,1);assert.equal(s.recordCount,1);
    s=act(db,old,'undo',1001);assert.equal(current(s).rir,1);
    s=act(db,ids(s),'rir',1002,-1);assert.equal(current(s).rir,0);assert.equal(s.deadline,deadline);
    assert.equal(current(s).pounds,42.5);assert.equal(current(s).planned_pounds,42.5);
    assert.equal(current(s).completion_attempts,current(saved).completion_attempts);
    s=act(db,ids(s),'complete',1021);assert.equal(s.recordCount,1);assert.equal(current(s).rir,0);assert.notEqual(s.restID,old.restID);
    const newer=s;
    for(const action of ['rir','clearRIR','undo','continueRest']){s=act(db,old,action,1022,1);assert.deepEqual(s,{...newer,remaining:mode==='positive'?19:0});}
    s=act(db,ids(s),'continueRest',1022);s=act(db,ids(s),'addSet',1022);
    assert.equal(current(s).rir,null);assert.equal(current(s).pounds,42.5);assert.equal(current(s).reps,8);
    assert.equal(current(s).planned_pounds,null);assert.equal(s.allSets[0].rir,0);
  });
  test('blank RIR permits completion; RIR does not bypass missing reps or alter next defaults',t=>{
    const seed=routineSeed({exercises:[{exerciseID:'blank',name:'Fictional blanks',trackRest:false,restSeconds:null,sets:[{pounds:null,reps:null},{pounds:0,reps:0}]}]});
    const {db,initial}=routineFixture(t,seed);let s=act(db,ids(initial),'rir',1000,1);
    s=act(db,ids(s),'rir',1000,1);
    s=act(db,ids(s),'complete');assert.equal(s.recordCount,0);assert.equal(s.restState,'not_started');
    s=act(db,ids(s),'clearRIR');s=act(db,ids(s),'reps',1000,1);s=act(db,ids(s),'complete');
    assert.equal(s.recordCount,1);assert.equal(s.allSets[0].rir,null);assert.equal(s.allSets[0].pounds,null);
    assert.equal(current(s).rir,null);assert.equal(current(s).pounds,0);assert.equal(current(s).reps,0);
  });
  test('RIR write failure rolls back and original-ID retry cannot edit an advanced set',t=>{
    const {db,initial}=fixture(t);const original=ids(initial);
    db.exec("CREATE TRIGGER fail_rir BEFORE UPDATE OF rir ON proof_sets_v5 BEGIN SELECT RAISE(ABORT,'forced RIR failure'); END");
    assert.throws(()=>act(db,original,'rir',1000,1),/forced RIR failure/);assert.deepEqual(read(db),initial);
    db.exec('DROP TRIGGER fail_rir');let s=act(db,original,'rir',1000,1);assert.equal(current(s).rir,0);
    s=act(db,ids(s),'complete');s=act(db,ids(s),'continueRest',1001);const before=read(db,1001);
    for(const action of ['rir','clearRIR'])assert.deepEqual(act(db,original,action,1001,1),before);
  });
  for(const phase of ['draft','active','acknowledged','undone','finished'])test('v7 additive migration preserves installed v6 '+phase+' data and retries safely',t=>{
    const {db,initial}=fixture(t);let s=initial;
    if(phase==='finished')s=finishAll(db,s);
    else if(phase!=='draft'){
      s=act(db,ids(s),'complete');
      if(phase==='acknowledged')s=act(db,ids(s),'continueRest',1001);
      if(phase==='undone')s=act(db,undoIDs(s),'undo',1001);
    }
    db.exec("DROP TRIGGER proof_set_edit_revision; DROP TRIGGER proof_no_completed_skip_insert; DROP TRIGGER proof_no_completed_skip_update; ALTER TABLE proof_sets_v5 DROP COLUMN skipped_at; ALTER TABLE proof_sets_v5 DROP COLUMN skip_token; ALTER TABLE proof_sets_v5 DROP COLUMN edit_revision; ALTER TABLE proof_session_v2 DROP COLUMN action_token; ALTER TABLE proof_workouts_v6 DROP COLUMN started_at; ALTER TABLE proof_workouts_v6 DROP COLUMN discarded_at; DROP TABLE proof_edit_requests; ALTER TABLE proof_sets_v5 DROP COLUMN rir; PRAGMA user_version=6");
    const tables=['proof_sets_v5','proof_rests_v2','proof_session_v2','proof_exercises_v5','proof_workouts_v6'];
    const before=Object.fromEntries(tables.map(name=>[name,db.prepare('SELECT * FROM '+name).all().map(r=>({...r}))]));
    sql.migrationsV7.push('SELECT * FROM deliberate_missing_table');
    try{assert.throws(()=>migrate(db),/deliberate_missing_table/);}finally{sql.migrationsV7.pop();}
    assert.equal(db.prepare('PRAGMA user_version').get().user_version,6);
    assert.equal(db.prepare('PRAGMA table_info(proof_sets_v5)').all().some(c=>c.name==='rir'),false);
    migrate(db);migrate(db);
    for(const table of tables)assert.deepEqual(db.prepare('SELECT * FROM '+table).all().map(r=>({...r})),before[table].map(r=>table==='proof_sets_v5'?{...r,rir:null,skipped_at:null,skip_token:null,edit_revision:0}:table==='proof_session_v2'?{...r,action_token:'legacy'}:table==='proof_workouts_v6'?{...r,started_at:null,discarded_at:null}:r));
    assert.equal(db.prepare('PRAGMA user_version').get().user_version,8);
  });
}

if (isMainThread) test('failed Complete rolls back record/rest while preserving draft RIR for retry',t=>{
  const {db,initial}=fixture(t);let s=act(db,ids(initial),'rir',1000,1);const draft=s;
  db.exec("CREATE TRIGGER fail_rir_rest BEFORE INSERT ON proof_rests_v2 BEGIN SELECT RAISE(ABORT,'forced rest failure'); END");
  assert.throws(()=>act(db,ids(s),'complete'),/forced rest failure/);assert.deepEqual(read(db),draft);
  db.exec('DROP TRIGGER fail_rir_rest');s=act(db,ids(s),'complete');
  assert.equal(s.recordCount,1);assert.equal(s.allSets[0].rir,0);assert.equal(s.deadline,1020);
});

if (isMainThread) test('Clear RIR on the editable set clears zero and preserves both neighboring sets',t=>{
  const {db,initial}=fixture(t);
  let s=act(db,ids(initial),'rir',1000,1);
  s=act(db,ids(s),'rir',1000,1);
  s=act(db,ids(s),'complete',1001);
  s=act(db,ids(s),'continueRest',1002);
  const before=act(db,ids(s),'rir',1003,1);
  assert.equal(current(before).ordinal,2);
  assert.equal(current(before).rir,0);
  const neighbors=snap=>snap.allSets.filter(row=>row.set_id!==before.setID);
  const after=act(db,ids(before),'clearRIR',1004);
  assert.equal(current(after).rir,null);
  assert.deepEqual(neighbors(after),neighbors(before));
  assert.equal(after.sets[0].rir,1);
  assert.equal(after.recordCount,before.recordCount);
  assert.equal(after.deadline,before.deadline);
});

if (isMainThread) test('first RIR plus after Clear records zero without changing blanks, plans, counts or rest',t=>{
  const {db,path,initial}=fixture(t);const before=initial;
  let s=act(db,ids(initial),'rir',1000,1);assert.equal(current(s).rir,0);
  s=act(db,ids(s),'rir',1000,1);assert.equal(current(s).rir,1);
  s=act(db,ids(s),'clearRIR');assert.equal(current(s).rir,null);
  s=act(db,ids(s),'rir',1000,-1);assert.equal(current(s).rir,null);
  s=act(db,ids(s),'rir',1000,1);assert.equal(current(s).rir,0);
  assert.deepEqual(s.allSets.map(({rir,edit_revision,...row})=>row),before.allSets.map(({rir,edit_revision,...row})=>row));
  assert.equal(s.deadline,before.deadline);assert.equal(s.recordCount,0);
  const reopened=open(path);try{assert.equal(current(read(reopened)).rir,0);}finally{reopened.close();}
});

if(isMainThread){
 test('skip, duplicate and undo skip preserve zero records and reject old generations',t=>{
  const {db,initial}=fixture(t);const old=ids(initial);let s=act(db,old,'skipSet');
  assert.equal(s.recordCount,0);assert.equal(s.allSets[0].skipped_at,1000);assert.equal(s.allSets[0].completed,0);assert.equal(s.deadline,null);assert.equal(current(s).ordinal,2);
  assert.deepEqual(act(db,old,'skipSet'),s);const skipped=ids(s);s=act(db,skipped,'undoSkip');assert.equal(current(s).ordinal,1);assert.equal(current(s).pounds,40);
  assert.deepEqual(act(db,old,'complete'),s);assert.deepEqual(act(db,skipped,'undoSkip'),s);
 });
 test('finish early skips all remaining sets; Undo restores drafts without changing completed history',t=>{
  const {db,initial}=fixture(t);let s=act(db,ids(initial),'complete');const deadline=s.deadline;
  s=act(db,ids(s),'continueRest',1001);const original=ids(s);s=act(db,original,'finishEarly',1002);
  assert.equal(s.recordCount,1);assert.equal(s.allSets.filter(x=>x.skipped_at!=null).length,2);assert.equal(s.plannedSetsRecorded,true);assert.equal(s.deadline,deadline);
  assert.deepEqual(act(db,original,'finishEarly',1002),s);s=act(db,ids(s),'undoSkip',1002);assert.equal(current(s).ordinal,2);assert.equal(s.allSets[0].completed,1);
 });
 test('all skipped supports explicit Next and final Finish without inventing records/rest',t=>{
  const {db,initial}=fixture(t);let s=act(db,ids(initial),'finishEarly');const old=ids(s);s=act(db,old,'nextExercise');assert.equal(s.exercises.find(e=>e.exercise_id===s.exerciseID).ordinal,2);
  assert.deepEqual(act(db,old,'nextExercise'),s);s=act(db,ids(s),'finishEarly');s=act(db,ids(s),'finishWorkout');assert.equal(s.finishedAt,1000);assert.equal(s.recordCount,0);assert.equal(s.deadline,null);
 });
 test('skip during undone rest preserves the deadline and acknowledgement; Undo skip restores draft',t=>{
  const {db,initial}=fixture(t);let s=act(db,ids(initial),'complete');s=act(db,undoIDs(s),'undo');const rest=[s.deadline,s.continuedAt,s.restID];s=act(db,ids(s),'skipSet');
  assert.deepEqual([s.deadline,s.continuedAt,s.restID],rest);s=act(db,ids(s),'undoSkip');assert.equal(current(s).ordinal,1);assert.deepEqual([s.deadline,s.continuedAt,s.restID],rest);
 });
 test('v8 defaults keep explicit zero records completed; competing Add and Next cannot change an added draft',t=>{
  const {db,initial}=fixture(t);let s=act(db,ids(initial),'finishEarly');const old=ids(s);s=act(db,old,'addSet');assert.equal(current(s).ordinal,4);assert.equal(current(s).pounds,null);assert.equal(current(s).reps,null);
  assert.deepEqual(act(db,old,'nextExercise'),s);assert.deepEqual(act(db,old,'addSet'),s);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version,8);
 });
}

// Exact-edit orchestration mirrors the native transaction, while executing production SQL.
function editActual(db,s,set,values,requestID=randomUUID(),override={}){
 const payload=JSON.stringify({sessionID:s.sessionID,setID:set.set_id,actionToken:s.actionToken,revision:set.edit_revision,requestID,...values,...override});
 const e=JSON.parse(payload);
 return transaction(db,()=>{
  const snapshot=readInternal(db);assert.equal(snapshot.sessionID,e.sessionID,'old session');
  const params={...e,payload};const prior=db.prepare('SELECT payload FROM proof_edit_requests WHERE request_id=?').get(requestID);
  if(prior){assert.equal(prior.payload,payload,'reused request');return snapshot;}
  assert.equal(run(db,sql.editSet,params),1,'stale, skipped or missing reps');
  run(db,'INSERT INTO proof_edit_requests(request_id,session_id,payload) VALUES(:requestID,:sessionID,:payload)',params);return readInternal(db);
 });
}
if(isMainThread){
test('exact edits persist nullable decimals and RIR; CAS prevents lost updates, exact retry is harmless',t=>{
 const {db,path,initial:s}=routineFixture(t);const before=current(s),request=randomUUID(),values={pounds:42.5,reps:null,rir:0};
 let edited=editActual(db,s,before,values,request);assert.equal(current(edited).pounds,42.5);assert.equal(current(edited).reps,null);assert.equal(current(edited).rir,0);
 assert.deepEqual(edited,editActual(db,s,before,values,request));assert.throws(()=>editActual(db,s,before,{...values,pounds:99}),/stale/);
 assert.throws(()=>editActual(db,s,before,{...values,pounds:99},request),/reused/);
 const reopened=open(path);try{assert.deepEqual(read(reopened),edited);}finally{reopened.close();}
 assert.equal(current(edited).planned_pounds,before.planned_pounds);assert.equal(edited.deadline,s.deadline);assert.equal(edited.recordCount,0);
});
test('exact edit rejects stale state after completion, skip, and competing adjustment; completed correction keeps rest/counts',t=>{
 const {db,initial:s}=fixture(t);let next=act(db,ids(s),'complete');
 assert.throws(()=>editActual(db,s,current(s),{pounds:99,reps:9,rir:2}),/stale/);
 const saved=next.allSets.find(r=>r.set_id===s.setID);let corrected=editActual(db,next,saved,{pounds:null,reps:9,rir:0});
 assert.equal(corrected.recordCount,1);assert.equal(corrected.deadline,next.deadline);assert.equal(corrected.allSets[0].completion_attempts,1);
 assert.throws(()=>editActual(db,corrected,corrected.allSets[0],{pounds:0,reps:null,rir:null}),/missing reps/);
 next=act(db,ids(corrected),'continueRest');const old=current(next);next=act(db,ids(next),'reps',1001,1);
 assert.throws(()=>editActual(db,next,old,{pounds:0,reps:10,rir:null}),/stale/);
 const preSkip=next;next=act(db,ids(next),'skipSet');assert.throws(()=>editActual(db,preSkip,current(preSkip),{pounds:0,reps:10,rir:null}),/stale/);
});
test('a recorded reps correction survives reopen with neighboring sets and the saved routine intact',t=>{
 const {db,path}=fixture(t);
 reset(db);
 const routineSql=require('../native/RoutineSQL.json');
 routineSql.schema.forEach(statement=>db.exec(statement));
 const plan=routineSeed();
 plan.exercises[0].sets.push({pounds:45,reps:10});
 const document=JSON.stringify(plan);
 run(db,routineSql.insertRoutine,{id:plan.id,name:plan.name,document});
 const loadPlan=()=>JSON.parse(all(db,routineSql.routines)[0].document);
 const started=startRoutine(db,plan,randomUUID(),loadPlan);
 const first=act(db,ids(started),'complete');
 const ready=act(db,ids(first),'continueRest');
 const before=act(db,ids(ready),'complete');
 const selected=before.allSets.find(row=>row.set_id===ready.setID);
 assert.equal(selected.completed,1);
 editActual(db,before,selected,{pounds:selected.pounds,reps:11,rir:selected.rir});
 const reopened=open(path);
 try{
  const after=read(reopened);
  const expected=before.allSets.map(row=>row.set_id===selected.set_id
   ? {...row,reps:11,edit_revision:row.edit_revision+1} : row);
  assert.deepEqual(after.allSets,expected);
  assert.equal(after.recordCount,before.recordCount);
  assert.equal(all(reopened,routineSql.routines)[0].document,document);
  assert.equal(reopened.prepare('SELECT COUNT(*) AS count FROM proof_edit_requests').get().count,1);
 }finally{reopened.close();}
});
test('exact-edit ledger failure rolls actuals and revision back, leaving a retry possible',t=>{
 const {db,initial:s}=fixture(t);db.exec("CREATE TRIGGER fail_edit BEFORE INSERT ON proof_edit_requests BEGIN SELECT RAISE(ABORT,'injected failure'); END");
 const request=randomUUID(),v={pounds:55.25,reps:9,rir:null};assert.throws(()=>editActual(db,s,current(s),v,request),/injected/);assert.deepEqual(read(db),s);
 db.exec('DROP TRIGGER fail_edit');assert.equal(current(editActual(db,s,current(s),v,request)).pounds,55.25);
});
test('finish-and-start preserves actuals, marks unperformed sets skipped, and retries find original new session',t=>{
 const {db,seed,initial}=routineFixture(t);const old=act(db,ids(initial),'complete');const request=randomUUID(),resolution={choice:'finish',sessionID:old.sessionID,token:resolutionToken(old)};
 const fresh=startRoutine(db,seed,request,()=>seed,resolution);assert.notEqual(fresh.sessionID,old.sessionID);assert.equal(fresh.recordCount,0);
 const archived=JSON.parse(db.prepare('SELECT archived_state FROM proof_workouts_v6 WHERE session_id=?').get(old.sessionID).archived_state);
 assert.equal(archived.recordCount,1);assert.ok(archived.finishedAt);assert.equal(archived.allSets[1].skipped_at,5000);assert.equal(archived.allSets[0].pounds,42.25);
 assert.equal(startRoutine(db,seed,request,()=>{throw Error('should not reload');},resolution).sessionID,fresh.sessionID);
 assert.throws(()=>startRoutine(db,seed,randomUUID(),()=>seed,resolution),/changed session/);
 assert.equal(act(db,ids(old),'undo',5001).sessionID,fresh.sessionID);assert.equal(read(db).recordCount,0);
});
test('discard-and-start deletes only selected unfinished session, retains older history and request tombstone',t=>{
 const {db,seed,initial}=routineFixture(t);const first=finishAll(db,initial);let active=startRoutine(db,seed);active=act(db,ids(active),'complete');
 const prior=db.prepare('SELECT archived_state FROM proof_workouts_v6 WHERE session_id=?').get(first.sessionID).archived_state;
 const request=randomUUID(),r={choice:'discard',sessionID:active.sessionID,token:resolutionToken(active)};const next=startRoutine(db,seed,request,()=>seed,r);
 assert.equal(db.prepare('SELECT count(*) n FROM proof_sets_v5 WHERE session_id=?').get(active.sessionID).n,0);
 const tomb=db.prepare('SELECT discarded_at,source_snapshot FROM proof_workouts_v6 WHERE session_id=?').get(active.sessionID);assert.equal(tomb.discarded_at,5000);assert.equal(tomb.source_snapshot,null);
 assert.equal(db.prepare('SELECT archived_state FROM proof_workouts_v6 WHERE session_id=?').get(first.sessionID).archived_state,prior);
 assert.equal(startRoutine(db,seed,request,()=>seed,r).sessionID,next.sessionID);
});
test('finish/discard decisions reject intervening edits; new-start failure rolls resolution back',t=>{
 for(const choice of ['finish','discard']){
 const {db,seed,initial}=routineFixture(t);const r={choice,sessionID:initial.sessionID,token:resolutionToken(initial)};
 let changed=act(db,ids(initial),'reps',1000,1);assert.throws(()=>startRoutine(db,seed,randomUUID(),()=>seed,r),/changed workout/);assert.deepEqual(read(db),changed);
 r.token=resolutionToken(changed);db.exec("CREATE TRIGGER fail_start BEFORE INSERT ON proof_session_v2 BEGIN SELECT RAISE(ABORT,'injected start failure'); END");
 assert.throws(()=>startRoutine(db,seed,randomUUID(),()=>seed,r),/injected/);assert.deepEqual(read(db),changed);
 db.exec('DROP TRIGGER fail_start');assert.notEqual(startRoutine(db,seed,randomUUID(),()=>seed,r).sessionID,changed.sessionID);
 }
});
test('v8 additive upgrade preserves zero completed records and active/continued/undone rests; idempotent rerun',t=>{
 for(const mode of ['active','continued','undone']){
 const {db,initial}=fixture(t);db.prepare('UPDATE proof_sets_v5 SET pounds=0,reps=0 WHERE set_id=?').run(initial.setID);let s=act(db,ids(initial),'complete');
 if(mode==='continued')s=act(db,ids(s),'continueRest');if(mode==='undone')s=act(db,undoIDs(s),'undo');
 db.exec('DROP TRIGGER proof_set_edit_revision;DROP TRIGGER proof_no_completed_skip_insert;DROP TRIGGER proof_no_completed_skip_update;DROP TABLE proof_edit_requests;ALTER TABLE proof_sets_v5 DROP COLUMN skipped_at;ALTER TABLE proof_sets_v5 DROP COLUMN skip_token;ALTER TABLE proof_sets_v5 DROP COLUMN edit_revision;ALTER TABLE proof_session_v2 DROP COLUMN action_token;ALTER TABLE proof_workouts_v6 DROP COLUMN started_at;ALTER TABLE proof_workouts_v6 DROP COLUMN discarded_at;PRAGMA user_version=7');
 const tables=['proof_sets_v5','proof_session_v2','proof_rests_v2','proof_workouts_v6'];const before=tables.map(table=>db.prepare('SELECT * FROM '+table).all());migrate(db);migrate(db);
 tables.forEach((table,i)=>{const after=db.prepare('SELECT * FROM '+table).all();before[i].forEach((row,n)=>Object.keys(row).forEach(k=>assert.equal(after[n][k],row[k],table+'.'+k)));});
 const after=read(db);assert.equal(after.allSets[0].pounds,0);assert.equal(after.allSets[0].reps,0);assert.equal(after.allSets[0].skipped_at,null);assert.equal(after.recordCount,s.recordCount);assert.equal(after.deadline,s.deadline);assert.equal(after.continuedAt,s.continuedAt);assert.equal(after.actionToken,'legacy');
 }
});

}

if(isMainThread){
test('failed batch skip rolls all rows and token back; exact retry can succeed',t=>{
 const {db,initial:s}=fixture(t);db.exec("CREATE TRIGGER fail_skip BEFORE UPDATE OF skipped_at ON proof_sets_v5 WHEN NEW.ordinal=2 AND NEW.skipped_at IS NOT NULL BEGIN SELECT RAISE(ABORT,'injected skip failure'); END");
 assert.throws(()=>act(db,ids(s),'finishEarly'),/injected/);assert.deepEqual(read(db),s);
 db.exec('DROP TRIGGER fail_skip');const done=act(db,ids(s),'finishEarly');assert.equal(done.sets.filter(r=>r.skipped_at!=null).length,3);assert.equal(done.recordCount,0);
});
test('v8 migration failure rolls back added columns and version without changing installed actuals',t=>{
 const {db,initial}=fixture(t);let s=act(db,ids(initial),'complete');
 db.exec('DROP TRIGGER proof_set_edit_revision;DROP TRIGGER proof_no_completed_skip_insert;DROP TRIGGER proof_no_completed_skip_update;DROP TABLE proof_edit_requests;ALTER TABLE proof_sets_v5 DROP COLUMN skipped_at;ALTER TABLE proof_sets_v5 DROP COLUMN skip_token;ALTER TABLE proof_sets_v5 DROP COLUMN edit_revision;ALTER TABLE proof_session_v2 DROP COLUMN action_token;ALTER TABLE proof_workouts_v6 DROP COLUMN started_at;ALTER TABLE proof_workouts_v6 DROP COLUMN discarded_at;PRAGMA user_version=7');
 const before=db.prepare('SELECT * FROM proof_sets_v5').all();db.exec('CREATE TABLE proof_edit_requests(collision TEXT)');
 assert.throws(()=>migrate(db),/already exists/);assert.equal(db.prepare('PRAGMA user_version').get().user_version,7);assert.deepEqual(db.prepare('SELECT * FROM proof_sets_v5').all(),before);
 db.exec('DROP TABLE proof_edit_requests');migrate(db);assert.equal(read(db).recordCount,s.recordCount);assert.equal(read(db).deadline,s.deadline);
});
}

if(isMainThread) test('old Finish/Discard confirmation cannot start a new session after the reviewed workout finishes',t=>{
 for(const choice of ['finish','discard']){
  const {db,seed,initial}=routineFixture(t);const resolution={choice,sessionID:initial.sessionID,token:resolutionToken(initial)};
  const finished=finishAll(db,initial);const before=db.prepare('SELECT * FROM proof_workouts_v6').all();
  assert.throws(()=>startRoutine(db,seed,randomUUID(),()=>seed,resolution),/changed workout/);
  assert.deepEqual(read(db),finished);assert.deepEqual(db.prepare('SELECT * FROM proof_workouts_v6').all(),before);
 }
});

if(isMainThread){
 const workerRun=data=>new Promise((resolve,reject)=>{const w=new Worker(__filename,{workerData:data});w.once('error',reject);w.once('exit',code=>code?reject(Error('worker failed')):resolve());});
 test('competing Skip and Complete preserve exactly one outcome; duplicate Undo skip restores once',async t=>{
  const {db,path,initial}=fixture(t);
  await Promise.all(['skipSet','complete'].map(action=>workerRun({path,ids:ids(initial),action})));
  let s=read(db);assert.equal(Number(s.allSets[0].completed)+Number(s.allSets[0].skipped_at!=null),1);
  assert.equal(s.recordCount,s.allSets[0].completed);if(!s.allSets[0].completed)assert.equal(s.deadline,null);
  if(s.awaitingContinue)s=act(db,ids(s),'continueRest');s=act(db,ids(s),'skipSet');const skipped=ids(s);
  await Promise.all([1,2].map(()=>workerRun({path,ids:skipped,action:'undoSkip'})));
  const restored=read(db);assert.notEqual(restored.actionToken,skipped.actionToken);assert.deepEqual(act(db,skipped,'undoSkip'),restored);
 });
 test('competing Finish and Discard confirmations create only one replacement workout',async t=>{
  const {db,path,initial,seed}=routineFixture(t);
  const results=await Promise.allSettled(['finish','discard'].map(choice=>workerRun({path,action:'startRoutine',seed,requestID:randomUUID(),resolution:{choice,sessionID:initial.sessionID,token:resolutionToken(initial)}})));
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.filter(r=>r.status==='rejected').length,1);
  assert.notEqual(read(db).sessionID,initial.sessionID);assert.equal(db.prepare('SELECT count(*) n FROM proof_workouts_v6').get().n,2);
 });
 test('v8 upgrade retains archived history and independent active-session data byte for byte',t=>{
  const {db,seed,initial}=routineFixture(t);finishAll(db,initial);let active=startRoutine(db,seed);active=act(db,ids(active),'complete');active=act(db,undoIDs(active),'undo');
  db.exec('DROP TRIGGER proof_set_edit_revision;DROP TRIGGER proof_no_completed_skip_insert;DROP TRIGGER proof_no_completed_skip_update;DROP TABLE proof_edit_requests;ALTER TABLE proof_sets_v5 DROP COLUMN skipped_at;ALTER TABLE proof_sets_v5 DROP COLUMN skip_token;ALTER TABLE proof_sets_v5 DROP COLUMN edit_revision;ALTER TABLE proof_session_v2 DROP COLUMN action_token;ALTER TABLE proof_workouts_v6 DROP COLUMN started_at;ALTER TABLE proof_workouts_v6 DROP COLUMN discarded_at;PRAGMA user_version=7');
  const before=db.prepare('SELECT session_id,source_snapshot,archived_state FROM proof_workouts_v6 ORDER BY session_id').all();const actuals=db.prepare('SELECT * FROM proof_sets_v5').all();migrate(db);migrate(db);
  assert.deepEqual(db.prepare('SELECT session_id,source_snapshot,archived_state FROM proof_workouts_v6 ORDER BY session_id').all(),before);
  const after=db.prepare('SELECT * FROM proof_sets_v5').all();actuals.forEach((r,i)=>Object.keys(r).forEach(k=>assert.equal(after[i][k],r[k])));
  assert.equal(read(db).sessionID,active.sessionID);assert.equal(read(db).deadline,active.deadline);assert.equal(read(db).undoneAt,active.undoneAt);
 });
}

function deleteCompleted(db, sessionID) {
  transaction(db, () => {
    const params = {sessionID, now: 6000};
    assert.equal(all(db, sql.completedWorkoutForDeletion, params).length, 1, 'not a completed workout');
    for (const query of sql.discardWorkout) run(db, query, params);
  });
}

if (isMainThread) test('deleting a finished fixture removes its sets and current pointer across reopen', t => {
  const {db, path, initial} = fixture(t);
  const finished = finishAll(db, initial);
  deleteCompleted(db, finished.sessionID);
  const reopened = open(path);
  try {
    assert.equal(read(reopened), null);
    assert.equal(reopened.prepare('SELECT COUNT(*) n FROM proof_sets_v5 WHERE session_id=?').get(finished.sessionID).n, 0);
    assert.throws(() => deleteCompleted(reopened, finished.sessionID), /not a completed workout/);
  } finally { reopened.close(); }
});

if (isMainThread) test('deleting an archive preserves another completion, the active workout and Start retry guard', t => {
  const {db, initial, seed} = routineFixture(t);
  const keep = finishAll(db, initial);
  const requestID = randomUUID();
  const remove = finishAll(db, startRoutine(db, seed, requestID));
  const active = startRoutine(db, seed);
  const archive = db.prepare('SELECT archived_state FROM proof_workouts_v6 WHERE session_id=?');
  const before = archive.get(keep.sessionID).archived_state;
  deleteCompleted(db, remove.sessionID);
  assert.equal(archive.get(remove.sessionID).archived_state, null);
  assert.equal(archive.get(keep.sessionID).archived_state, before);
  assert.ok(all(db, sql.startRequest, {requestID})[0].discarded_at);
  for (const sessionID of [active.sessionID, remove.sessionID, randomUUID()]) {
    assert.throws(() => deleteCompleted(db, sessionID), /not a completed workout/);
  }
  assert.deepEqual(read(db), active);
});

if (isMainThread) test('failed history deletion rolls back sets, pointer and completion status', t => {
  const {db, initial} = routineFixture(t);
  const finished = finishAll(db, initial);
  const before = read(db);
  db.exec("CREATE TRIGGER reject_delete BEFORE UPDATE OF discarded_at ON proof_workouts_v6 BEGIN SELECT RAISE(ABORT,'injected failure'); END");
  assert.throws(() => deleteCompleted(db, finished.sessionID), /injected failure/);
  assert.deepEqual(read(db), before);
  db.exec('DROP TRIGGER reject_delete');
  deleteCompleted(db, finished.sessionID);
  assert.equal(read(db), null);
});
