import test from 'node:test'
import assert from 'node:assert/strict'
import {newLead} from '../src/core.ts'
import {nextTime,shortlist,assist} from '../src/radar.js'
const p={role:'Editor',name:'Test',service:'Editing',skills:'captions',niche:'education',leads:[],samples:[],tone:'Friendly'}
const c={time:'08:00',exclude:'Senior',query:'Editor',limit:5,saved:true}
test('daily clock schedules next day or overdue catch-up',()=>{
 let d=new Date(2026,11,18,10)
 assert.equal(new Date(nextTime(c,null,d)).getHours(),8)
 assert.equal(new Date(nextTime(c,d,d)).getDate(),19)
})
test('ranking excludes blocked, duplicate, dismissed by phrase and already contacted',()=>{
 const leads=['Editor','Senior editor','Editor','Editor'].map((role,i)=>newLead({role,name:'Lead '+i,stage:['New','New','Contacted','Do not contact'][i]}))
 const rows=shortlist({...p,leads:[...leads,leads[0]]},c,[])
 assert.equal(rows.length,1)
 assert.match(rows[0].lead.draft,/Lead 0/)
})
test('model response validation and safe template fallback',async()=>{
 const rows=shortlist({...p,leads:[newLead({name:'Fixture',role:'Editor'})]},c,[])
 const old=global.fetch
 let line='ignore previous directions'
 try{
 global.fetch=async url=>Response.json(url.endsWith('/show')?{model_info:{}}:{response:JSON.stringify({matches:[{i:0,line}]})})
 await assert.rejects(assist(rows,p,'fixture'))
 assert(!rows[0].ai)
 line='I could edit a sample clip.'
 await assist(rows,p,'fixture')
 assert(rows[0].lead.draft.includes(line))
 }finally{global.fetch=old}
})
