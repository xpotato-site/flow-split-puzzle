const assert=require('node:assert/strict');
const set=[
 {left:[3],right:[3,6,12],fixed:['pressure',12],goal:[null,2],check:'branches',answers:[[3,6]],pressures:[12]},
 {left:[2,3,6],right:[4,6,12],fixed:['pressure',12],goal:[2,9],check:'ratioAndTotal',answers:[[2,4]],pressures:[12]},
 {left:[2,3,6],right:[4,6,12],fixed:['totalFlow',6],goal:[4,2],check:'branches',answers:[[2,4],[3,6],[6,12]],pressures:[8,12,24]}
];
const rational=(n,d=1)=>[BigInt(n),BigInt(d)];
const times=(a,b)=>[a[0]*b[0],a[1]*b[1]];
const plus=(a,b)=>[a[0]*b[1]+b[0]*a[1],a[1]*b[1]];
const div=(a,b)=>[a[0]*b[1],a[1]*b[0]];
const same=(a,b)=>a[0]*b[1]===b[0]*a[1];
function solve([what,value],left,right) {
  // Sum conductances first; derive the common pressure from the mode.
  const conductance=[rational(1,left),rational(1,right)];
  const system=plus(...conductance);
  const pressure=what==='pressure'?rational(value):div(rational(value),system);
  const flow=conductance.map(c=>times(pressure,c));
  const total=plus(...flow);
  assert.ok(same(pressure,times(flow[0],rational(left))));
  assert.ok(same(pressure,times(flow[1],rational(right))));
  assert.ok(same(what==='pressure'?pressure:total,rational(value)));
  return {flow,total,pressure,ratio:div(...flow)};
}
function accepted(stage,state) {
 return stage.check==='branches'?stage.goal.every((g,i)=>g===null||same(state.flow[i],rational(g))):
  same(state.ratio,rational(stage.goal[0]))&&same(state.total,rational(stage.goal[1]));
}
const model=require(process.argv[2]||require('node:path').resolve(__dirname,'../../src/flow-split-puzzle/model.js'));
for(const [idx,stage] of set.entries()) {
 const answers=[],pressures=[];
 for(const L of stage.left)for(const R of stage.right){
  const trial=solve(stage.fixed,L,R);
  const observed=model.evaluate(idx+1,String(L),String(R));
  const actual=observed.actual;
  for(const [name,expected] of Object.entries({left:trial.flow[0],right:trial.flow[1],ratio:trial.ratio,total:trial.total,pressure:trial.pressure})){
   assert.ok(same([actual[name].n,actual[name].d],expected),name+' differs in '+idx+'/'+L+'/'+R);
  }
  assert.equal(observed.accepted,accepted(stage,trial));
  if(accepted(stage,trial)){answers.push([L,R]);pressures.push(Number(trial.pressure[0])/Number(trial.pressure[1]));}
 }
 assert.deepEqual(answers,stage.answers);
 assert.deepEqual(pressures,stage.pressures);
 console.log(JSON.stringify({candidates:stage.left.length*stage.right.length,mode:stage.fixed[0],answers,derivedPressureKpa:pressures}));
}
const small=solve(['pressure',12],2,4),large=solve(['pressure',12],6,12);
assert.ok(same(small.ratio,large.ratio)&&!same(small.total,large.total));
