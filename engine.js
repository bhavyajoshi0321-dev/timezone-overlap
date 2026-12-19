'use strict';
(function (scope) {
  const minute = 60000, day = 1440 * minute, weekdays = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const zones = {
    'Asia/Kolkata':'India', 'America/New_York':'New York', 'America/Los_Angeles':'Los Angeles',
    'Europe/London':'London', 'Europe/Berlin':'Berlin', 'Asia/Dubai':'Dubai',
    'Asia/Singapore':'Singapore', 'Asia/Kathmandu':'Kathmandu', 'Asia/Tokyo':'Tokyo',
    'Australia/Sydney':'Sydney', 'Pacific/Auckland':'Auckland', 'UTC':'UTC',
  };
  const formatters = new Map();
  function formatter(tz) {
    if (!formatters.has(tz)) formatters.set(tz, new Intl.DateTimeFormat('en-GB', {
      timeZone:tz, weekday:'short', month:'2-digit', day:'2-digit', year:'numeric',
      hour:'2-digit', minute:'2-digit', hourCycle:'h23', timeZoneName:'shortOffset'
    }));
    return formatters.get(tz);
  }
  function local(time, zone) {
    const parts = {};
    for (const token of formatter(zone).formatToParts(time)) parts[token.type] = token.value;
    return { date:parts.year+'-'+parts.month+'-'+parts.day, day:parts.weekday,
      minute:Number(parts.hour)*60+Number(parts.minute), time:parts.hour+':'+parts.minute, offset:parts.timeZoneName };
  }
  function parseDate(value) {
    if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return NaN;
    const time = Date.parse(value+'T00:00:00Z');
    return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value ? time : NaN;
  }
  function working(start, duration, people, weekends = false) {
    if (!Number.isFinite(start) || !Number.isInteger(duration) || duration < 1 || duration > 120) return false;
    for (const city of people) {
      let date = null;
      for (let i=0; i<duration; i++) {
        const stamp = local(start+i*minute, city.zone);
        if (date === null) date = stamp.date;
        if (stamp.date !== date || stamp.minute<city.start || stamp.minute>=city.end || (!weekends && !weekdays.slice(0,5).includes(stamp.day))) return false;
      }
    }
    return true;
  }
  function plan(start, duration, people, weekends = false) {
    if (!Number.isFinite(start) || !Number.isInteger(duration) || duration < 1 || duration > 120 || people.length < 2 || people.length > 4 || new Set(people.map(p=>p.zone)).size!==people.length) return [];
    const windowLength = 7*1440+duration, blocked = new Uint8Array(windowLength);
    const boundaries = new Uint8Array(windowLength);
    for (const city of people) {
      if (!Object.hasOwn(zones,city.zone) || !(city.start >= 0 && city.start<city.end && city.end <= 1440)) return [];
      let prior = null;
      for (let m=0;m<windowLength;m++) {
        const stamp = local(start+m*minute, city.zone);
        if (stamp.minute<city.start || stamp.minute>=city.end || (!weekends&&stamp.day!=='Mon'&&stamp.day!=='Tue'&&stamp.day!=='Wed'&&stamp.day!=='Thu'&&stamp.day!=='Fri')) blocked[m]=1;
        if (m && prior!==stamp.date) boundaries[m]=1;
        prior=stamp.date;
      }
    }
    const bad = new Uint16Array(windowLength+1), jumps = new Uint16Array(windowLength+1);
    for (let m=0;m<windowLength;m++) {bad[m+1]=bad[m]+blocked[m]; jumps[m+1]=jumps[m]+boundaries[m];}
    return Array.from({length:7},(_,d)=>{
      const from=d*1440, slots=[];
      for (let m=from;m<from+1440;m+=15) {
        if (bad[m+duration]===bad[m]&&jumps[m+duration]===jumps[m+1]) slots.push(start+m*minute);
      }
      return slots;
    });
  }
  function localLabel(start, duration, zone) {
    const first=local(start,zone), last=local(start+duration*minute,zone);
    const end=(first.date===last.date?'':last.day+' '+last.date+' ')+last.time+(first.offset===last.offset?'':' '+last.offset);
    return first.day+' '+first.date+' · '+first.time+' '+first.offset+' to '+end;
  }
  const utcStamp = value => new Date(value).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/, 'Z');
  function calendar(start,duration,now=Date.now()) {
    if (!Number.isFinite(start)||!Number.isInteger(duration)||duration<1||duration>120) throw new TypeError('Invalid meeting');
    return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Overlap//Meeting Planner//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT',
      'UID:'+start+'-'+duration+'@overlap.invalid','DTSTAMP:'+utcStamp(now),'DTSTART:'+utcStamp(start),
      'DTEND:'+utcStamp(start+duration*minute),'SUMMARY:Planned meeting','END:VEVENT','END:VCALENDAR',''].join('\r\n');
  }
  const api={minute,day,zones,local,parseDate,working,plan,localLabel,utcStamp,calendar};
  if(typeof module!=='undefined'&&module.exports) module.exports=api; else scope.Overlap=api;
})(globalThis);