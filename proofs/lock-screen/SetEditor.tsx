import {Text,midnight} from './Midnight';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Alert, Button, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { numberField } from './routineModel';
import type { ProofModule, Snapshot, WorkoutSet } from './workoutModel';
export default function SetEditor({native,snapshot,set,close,saved,registerLeave}:{native:ProofModule;snapshot:Snapshot;set:WorkoutSet;close():void;saved(value:Snapshot):void;registerLeave?(guard:(action:()=>void)=>void):void}){
 // One mounted editor owns one original target, revision and input buffer.
 // App remounts it for an explicitly accepted new link; prop changes cannot retarget a save.
 const original=useRef({snapshot,set}).current;snapshot=original.snapshot;set=original.set;
 const [pounds,P]=useState(set.pounds==null?'':String(set.pounds)),[reps,R]=useState(set.reps==null?'':String(set.reps)),[rir,I]=useState(set.rir==null?'':String(set.rir));
 const [busy,B]=useState(false),[error,E]=useState('');
 const [repsError,setRepsError]=useState('');
 const [visible,setVisible]=useState<boolean|null>(null);
 const [changingVisibility,setChangingVisibility]=useState(false);
 const visibilityLock=useRef(false);
 useEffect(()=>{
   let mounted=true;
   native.getLockScreenRIRVisible().then(value=>{if(mounted)setVisible(value);})
     .catch(()=>{if(mounted)E('Could not read the Lock Screen setting. Reopen Edit Set to retry.');});
   return ()=>{mounted=false;};
 },[native]);
 async function changeVisibility(value:boolean){
   if(visible===null||visibilityLock.current)return;
   visibilityLock.current=true;setChangingVisibility(true);
   try{await native.setLockScreenRIRVisible(value);setVisible(value);}
   catch{E('Could not update the Lock Screen setting. Try again.');}
   finally{visibilityLock.current=false;setChangingVisibility(false);}
 }
 const savePhase=useRef<'idle'|'confirming'|'saving'>('idle');
 const retry=useRef<{values:string;payload:string}|null>(null);
 function leave(action:()=>void){
  if(savePhase.current==='confirming')return;
  if(savePhase.current==='saving'){E('Wait for this save to finish.');return;}
  const dirty=pounds!==(set.pounds==null?'':String(set.pounds))||reps!==(set.reps==null?'':String(set.reps))||rir!==(set.rir==null?'':String(set.rir));
  if(!dirty){action();return;}
  Alert.alert('Leave these set edits?','Your changes to this set haven’t been saved.',[{text:'Keep editing',style:'cancel'},{text:'Discard edits',style:'destructive',onPress:action}]);
 }
 useLayoutEffect(()=>{registerLeave?.(leave);},[registerLeave,leave]);
 const repInput=useRef<TextInput>(null);
 const fixture=snapshot.exercises.find(e=>e.exerciseID===set.exerciseID)?.sourceExerciseID==null;
 function validateReps(text:string):number|null|undefined{
  try{
   const count=numberField(text,'Reps',fixture?30:1000,false,set.completed);
   setRepsError('');
   return count;
  }catch(e){
   setRepsError((e as Error).message);
   return undefined;
  }
 }
 function changeReps(text:string){
  R(text);
  if(repsError)validateReps(text);
 }
 function requestSave(){
  if(savePhase.current!=='idle')return;
  E('');
  const count=validateReps(reps);
  if(count===undefined){repInput.current?.focus();return;}
  if(!set.completed){void save(count);return;}
  savePhase.current='confirming';
  Alert.alert('Correct this recorded set?','This deliberately updates its actual values. The routine and other sets stay unchanged.',[
   {text:'Cancel',style:'cancel',onPress:()=>{savePhase.current='idle';}},
   {text:'Save correction',onPress:()=>{if(savePhase.current==='confirming')void save(count);}},
  ]);
 }
 async function save(count:number|null){savePhase.current='saving';B(true);E('');try{
  const values={pounds:numberField(pounds,'Pounds',fixture?200:2000,true),reps:count,rir:numberField(rir,'RIR',10)};const key=JSON.stringify(values);
  if(!retry.current||retry.current.values!==key){const requestID=await native.newRoutineStartRequest();retry.current={values:key,payload:JSON.stringify({...values,sessionID:snapshot.sessionID,setID:set.setID,actionToken:snapshot.actionToken??'legacy',revision:set.editRevision??0,requestID})};}
  const result=await native.editWorkoutSet(retry.current.payload);saved(result);
 }catch(e){E(e instanceof Error?e.message:'Could not save. Your edits remain here.');}finally{savePhase.current='idle';B(false);}}
 return <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
 <Text style={styles.heading}>Edit Set</Text><Text>{snapshot.exercises.find(e=>e.exerciseID===set.exerciseID)?.name} · Set {set.number}</Text>
 <Text>Only this workout’s entered values change. Routine targets and rest stay unchanged.</Text>
 <View style={styles.card}>{([['Pounds',pounds,P,'decimal-pad'],['Reps',reps,changeReps,'number-pad'],['RIR (optional)',rir,I,'number-pad']] as const).map(([label,value,change,keyboardType])=>{
  const fieldError=label==='Reps'?repsError:'';
  return <View key={label}>
   <Text>{label}</Text>
   <TextInput ref={label==='Reps'?repInput:undefined} accessibilityLabel={label} accessibilityHint={fieldError||undefined}
    style={[styles.input,!!fieldError&&{borderColor:'#FFB4AD',borderWidth:2}]} value={value}
    onChangeText={change} keyboardType={keyboardType} editable={!busy}/>
   {!!fieldError&&<Text accessibilityRole="alert">{fieldError}</Text>}
  </View>;
 })}</View>
 <View style={styles.preference}>
   <Text style={{flex:1}}>Show RIR on Lock Screen</Text>
   <Switch accessibilityLabel="Show RIR on Lock Screen" value={visible===true}
     disabled={visible===null||changingVisibility||busy} onValueChange={changeVisibility}/>
 </View>
 {!!error&&<Text accessibilityRole="alert">{error}</Text>}
 <Button title="Save changes" disabled={busy} onPress={requestSave}/>
 <Button title="Cancel" disabled={busy} onPress={()=>leave(close)}/>
 </ScrollView>;
}
const styles=StyleSheet.create({preference:{flexDirection:'row',alignItems:'center',gap:12,minHeight:44},page:{padding:20,gap:18},heading:{fontSize:25,fontWeight:'700'},card:{padding:18,gap:16,backgroundColor:'#273246',borderWidth:2,borderColor:'#3A4961',borderRadius:16},input:{borderWidth:1,borderColor:'#9caac0',borderRadius:8,minHeight:48,padding:12,color:'#F1F4FA'}});
