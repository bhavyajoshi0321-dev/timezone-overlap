'use strict';
const test=require('node:test'), a=require('node:assert/strict'), O=require('../engine.js');
const at=s=>Date.parse(s);
test('New York spring DST skips all of 02:00 (2027)',()=>{
 const before=O.local(at('2027-03-14T06:59:00Z'),'America/New_York');
 const after=O.local(at('2027-03-14T07:00:00Z'),'America/New_York');
 a.equal(before.time,'01:59');a.equal(before.offset,'GMT-5');a.equal(after.time,'03:00');a.equal(after.offset,'GMT-4');
});
test('New York fall DST repeats 01:30 with different offsets',()=>{
 const x=O.local(at('2027-11-07T05:30:00Z'),'America/New_York'),y=O.local(at('2027-11-07T06:30:00Z'),'America/New_York');
 a.equal(x.time,'01:30');a.equal(y.time,x.time);a.notEqual(x.offset,y.offset);
});
test('local date rolls over individually rather than using UTC weekday',()=>{
 const t=at('2027-03-15T01:00:00Z');
 a.equal(O.local(t,'America/New_York').date,'2027-03-14');
 a.equal(O.local(t,'Asia/Kolkata').date,'2027-03-15');
 a.equal(O.local(t,'Asia/Kolkata').time,'06:30');
});
test('DST-gap slot allowed only if all real minutes are in working hours',()=>{
 const start=at('2027-03-14T06:30:00Z');
 const cities=[{zone:'America/New_York',start:60,end:5*60},{zone:'Asia/Kolkata',start:720,end:840}];
 a.equal(O.working(start,60,cities,true),true);
 cities[0].end=180;
 a.equal(O.working(start,60,cities,true),false);
});
test('planner checks full duration, correct weekend and non-hour zone offsets',()=>{
 const week=at('2027-03-12T00:00:00Z');
 const cities=[{zone:'Asia/Kolkata',start:720,end:840},{zone:'America/New_York',start:60,end:300}];
 const all=O.plan(week,60,cities,true), weekday=O.plan(week,60,cities,false);
 a.equal(all.length,7);a.ok(all[2].includes(at('2027-03-14T06:30:00Z')));a.equal(weekday[2].length,0);
 a.ok(!all[2].includes(at('2027-03-14T07:45:00Z')));
 const shifted=O.local(at('2027-03-14T05:00:00Z'),'Asia/Kathmandu');a.equal(shifted.time,'10:45');
});
test('invalid dates and repeat zones rejected',()=>{
 a.ok(Number.isNaN(O.parseDate('2027-02-29')));a.ok(Number.isFinite(O.parseDate('2028-02-29')));
 const z={zone:'UTC',start:0,end:1440};
 a.deepEqual(O.plan(at('2027-01-04T00:00:00Z'),30,[z,z]),[]);
});
test('calendar uses UTC and encodes day rollover without a local offset',()=>{
 const t=at('2027-03-13T23:45:00Z');
 const text=O.calendar(t,30,t);
 a.ok(text.endsWith('END:VCALENDAR\r\n'));a.match(text,/DTSTART:20270313T234500Z\r\nDTEND:20270314T001500Z/);
});
test('selection explicitly reports both DST offsets in a local-time range',()=>{
 a.equal(O.localLabel(at('2027-03-14T06:30:00Z'),60,'America/New_York'),'Sun 2027-03-14 · 01:30 GMT-5 to 03:30 GMT-4');
});