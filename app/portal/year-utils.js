// Year lists grow by themselves: they run up to next year (Asia/Dhaka), so when 2027 begins 2028 appears.
export const dhakaYear=()=>Number(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric'}).format(new Date()));
export const yearList=(start,selected)=>{const end=Math.max(dhakaYear()+1,Number(selected)||0);const from=Math.min(start,Number(selected)||start);return Array.from({length:end-from+1},(_,i)=>from+i)};
