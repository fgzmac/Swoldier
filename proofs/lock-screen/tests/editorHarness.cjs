// Executes the production editor's transpiled JS with a minimal hook/element harness.
// This checks buffer/target/leave-guard logic, not React Native rendering or Swift.
function editorHarness(component='SetEditor',exportName='default',environment={}){
 const fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),{createRequire}=require('node:module'),path=require('node:path');
 const filename=path.resolve(__dirname,'../'+component+'.tsx'),localRequire=createRequire(filename),slots=[],alerts=[],effects=[];let cursor=0;
 const effect=(fn,deps)=>{const n=cursor++,old=slots[n];if(!old||deps.some((v,i)=>v!==old[i]))effects.push(fn);slots[n]=deps;};
 const hooks={useEffect:effect,useRef(value){const n=cursor++;return slots[n]??(slots[n]={current:value});},useState(value){const n=cursor++;if(!(n in slots))slots[n]=value;return[slots[n],next=>{slots[n]=typeof next==='function'?next(slots[n]):next;}];},useLayoutEffect:effect};
 const element=(type,props,key)=>({type,props:props??{},key});const rn={AppState:{addEventListener:()=>({remove(){}})},Alert:{alert(...args){alerts.push(args);}},StyleSheet:{create:value=>value}};
 for(const name of ['Button','Pressable','ScrollView','Switch','Text','TextInput','View'])rn[name]=name;
 Object.assign(rn,environment.rn);
 const compiled=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};vm.runInNewContext(compiled,{Error,module,exports:module.exports,setTimeout:()=>0,clearTimeout:()=>{},setInterval:()=>0,clearInterval:()=>{},require:name=>environment.modules?.[name]??(name==='./Midnight'?{Text:'Text',midnight:{text:'#F1F4FA'}}:name==='./Organizer'?{Action:'Button',Groups:'Groups'}:name==='react'?hooks:name==='react-native'?rn:name==='react/jsx-runtime'?{jsx:element,jsxs:element}:localRequire(['./routineModel','./workoutModel'].includes(name)?name+'.ts':name)),console});
 return {alerts,render(props){cursor=0;const tree=module.exports[exportName](props);effects.splice(0).forEach(fn=>fn());return tree;}};
}
function descendants(tree){if(!tree||typeof tree!=='object')return[];return[tree,...[tree.props?.children].flat(Infinity).flatMap(descendants)];}

module.exports = {editorHarness, descendants};
