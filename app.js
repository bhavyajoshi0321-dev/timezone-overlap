'use strict';
const O=Overlap, $=id=>document.getElementById(id);
const localDate=stamp=>new Date(stamp).toISOString().slice(0,10);
const dayFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short'});
const clockFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const clock=stamp=>clockFormat.format(stamp);
const toMins=text=>/^\d{2}:\d{2}$/.test(text)?Number(text.slice(0,2))*60+Number(text.slice(3)):NaN;
let cities=[{zone:'Asia/Kolkata',from:'14:00',to:'21:30'},{zone:'America/New_York',from:'08:00',to:'16:00'}];
let active=0, selected=null, slots=[], shiftToResult=false, calendarURL='', renderTimer=0;
const baseDate=new Date(), dateNow=Date.UTC(baseDate.getUTCFullYear(),baseDate.getUTCMonth(),baseDate.getUTCDate());
$('date').value=localDate(dateNow);
function el(name,props={},text) {const x=document.createElement(name);for(const [key,val] of Object.entries(props))x.setAttribute(key,val);if(text!==undefined)x.textContent=text;return x;}
function inputLabel(name,control){const label=el('label',{},name+' ');label.append(control);return label;}
function renderCities(target) {
  $('cities').replaceChildren();
  cities.forEach((city,i)=>{
    const item=el('div',{class:'city'}), header=el('div',{class:'city-head'});
    header.append(el('span',{},'CITY '+String(i+1).padStart(2,'0')));
    if(cities.length>2){
      const remove=el('button',{type:'button',class:'quiet','aria-label':'Remove city '+(i+1)},'Remove');
      remove.onclick=()=>{cities.splice(i,1);renderCities('add');update();};header.append(remove);
    }
    const zone=el('select',{id:'zone-'+i,'aria-label':'City '+(i+1)});
    for(const [key,label] of Object.entries(O.zones)){const option=el('option',{value:key},label);zone.append(option);}
    zone.value=city.zone;zone.onchange=()=>{city.zone=zone.value;update();};
    const from=el('input',{type:'time',id:'from-'+i,'aria-label':'City '+(i+1)+' work start'}),to=el('input',{type:'time',id:'to-'+i,'aria-label':'City '+(i+1)+' work end'});
    from.value=city.from;to.value=city.to;
    from.onchange=()=>{city.from=from.value;update();};to.onchange=()=>{city.to=to.value;update();};
    const times=el('div',{class:'city-times'});times.append(inputLabel('From',from),inputLabel('To',to));
    item.append(header,zone,times);$('cities').append(item);
  });
  $('add').disabled=cities.length>=4;if(target)$(target)?.focus();
}
function renderTimeline(focusDay=false){
  const timeline=$('timeline');timeline.replaceChildren();const start=O.parseDate($('date').value);
  if(!Number.isFinite(start))return;
  for(let d=0;d<7;d++){
    const timestamp=start+d*O.day, list=slots[d]??[], label=dayFormat.format(timestamp);
    const btn=el('button',{class:'day','aria-pressed':String(d===active),'aria-label':label+', '+list.length+' possible starts',id:'day-'+d});
    const name=el('span',{class:'day-name'},label), graphic=el('span',{class:'ruler','aria-hidden':'true'});
    for(const slot of list) {
      const tick=el('span',{class:slot===selected&&d===active?'tick chosen':'tick'});
      tick.style.left=((slot-timestamp)/O.day*100)+'%'; tick.style.width=(15/1440*100)+'%';
      graphic.append(tick);
    }
    btn.append(name,graphic,el('span',{class:'count'},list.length+' starts'));
    btn.onclick=()=>{active=d;selected=null;renderResult();renderTimeline(true);};
    timeline.append(btn);
  }
  if(focusDay)$('day-'+active)?.focus();
}
function renderResult(){
  const list=slots[active]??[];
  $('details').hidden=!list.length;
  const length=Number($('duration').value);
  $('summary').textContent=list.length?list.length+' possible '+length+'-minute starts on this UTC day.':'No shared time for this UTC day. Pick another day, shorten the meeting, or adjust work hours.';
  $('copy-status').textContent='';$('copy-fallback').hidden=true;
  if(!list.length)return;
  if(!list.includes(selected))selected=list[0];
  const select=$('slot');select.replaceChildren(...list.map(s=>el('option',{value:s},clock(s)+' UTC')));select.value=String(selected);
  const rows=$('local-times');rows.replaceChildren();const output=[];
  for(const city of cities){
    const b=O.localLabel(selected,length,city.zone),line=el('div');line.append(el('dt',{},O.zones[city.zone]),el('dd',{},b));rows.append(line);
    output.push(O.zones[city.zone]+': '+b);
  }
  $('copy-text').value=length+'-minute meeting · '+output.join(' | ');
  if(calendarURL)URL.revokeObjectURL(calendarURL);
  calendarURL=URL.createObjectURL(new Blob([O.calendar(selected,length)],{type:'text/calendar;charset=utf-8'}));$('calendar').href=calendarURL;
}
function update(){
  clearTimeout(renderTimer);
  renderTimer=setTimeout(()=>{
    const start=O.parseDate($('date').value), length=Number($('duration').value);
    const people=cities.map(city=>({zone:city.zone,start:toMins(city.from),end:toMins(city.to)}));
    let error='';
    if(!Number.isFinite(start)||!$('date').validity.valid) error='Choose a valid UTC start date in the supported range.';
    else if(new Set(people.map(x=>x.zone)).size!==cities.length) error='Choose a different time zone for each city.';
    else if(people.some(x=>!(x.start>=0&&x.end>x.start))) error='Every city needs an end time later than its start time.';
    $('settings-error').hidden=!error;$('settings-error').textContent=error;
    slots=error?[]:O.plan(start,length,people,$('weekends').checked);
    $('week-label').textContent=Number.isFinite(start)?dayFormat.format(start)+' – '+dayFormat.format(start+6*O.day)+' (UTC)':'';
    if(!slots[active]?.length){const best=slots.findIndex(a=>a.length);if(best>=0)active=best;}
    renderResult();renderTimeline();if(shiftToResult){shiftToResult=false;$('slot-title').focus();}
  },75);
}
$('settings').addEventListener('submit',event=>event.preventDefault());
for(const id of ['date','duration','weekends']) $(id).addEventListener('change',()=>{active=0;selected=null;update();});
$('add').onclick=()=>{const zone=Object.keys(O.zones).find(z=>!cities.some(c=>c.zone===z));if(cities.length>=4)return;cities.push({zone,from:'08:00',to:'17:00'});renderCities('zone-'+(cities.length-1));update();};
$('prev').onclick=()=>moveWeek(-7);$('next').onclick=()=>moveWeek(7);
function moveWeek(direction) {
  const target=O.parseDate($('date').value)+direction*O.day;if(!Number.isFinite(target))return;
  const value=localDate(target);if(value<$('date').min||value>$('date').max)return;
  $('date').value=value;active=0;selected=null;update();
}
$('slot').onchange=()=>{selected=Number($('slot').value);renderResult();renderTimeline();$('slot').focus();};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('copy-text').value);$('copy-status').textContent='Local meeting times copied.';}
  catch{$('copy-fallback').hidden=false;$('copy-text').focus();$('copy-text').select();$('copy-status').textContent='Copy the selected text.';}
};
$('dst').onclick=()=>{
  $('date').value='2027-03-12';$('weekends').checked=true;$('duration').value='60';active=2;selected=Date.parse('2027-03-14T06:30:00Z');
  shiftToResult=true;cities=[{zone:'Asia/Kolkata',from:'11:30',to:'14:00'},{zone:'America/New_York',from:'01:00',to:'05:00'}];renderCities();update();
};
renderCities();update();