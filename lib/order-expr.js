// Order quantity box: a plain number, or a sum typed the way the Excel sheet has it (50+150+400, 30*2+10). No eval: a tiny parser for + - * / and brackets.
export function evalQty(input){
 const s=String(input??'').replace(/,/g,'').replace(/\s+/g,'');
 if(!s)return null;
 if(!/^[0-9+\-*/().]+$/.test(s))return null;
 let i=0;
 const peek=()=>s[i];
 function num(){
  if(peek()==='('){i++;const v=add();if(peek()!==')')throw 0;i++;return v}
  if(peek()==='-'){i++;return -num()}
  const m=/^\d*\.?\d+/.exec(s.slice(i));if(!m)throw 0;i+=m[0].length;return Number(m[0]);
 }
 function mul(){let v=num();while(peek()==='*'||peek()==='/'){const o=s[i++];const r=num();v=o==='*'?v*r:v/r}return v}
 function add(){let v=mul();while(peek()==='+'||peek()==='-'){const o=s[i++];const r=mul();v=o==='+'?v+r:v-r}return v}
 try{const v=add();if(i!==s.length||!Number.isFinite(v))return null;return Math.round(v*1000)/1000}catch{return null}
}
// Stored: qty (number) and, when the box held a sum, expr (the text), so the breakdown stays visible.
export function qtyFields(input){
 const v=evalQty(input);if(v===null)return null;
 const t=String(input).replace(/\s+/g,'');
 return {qty:v,expr:/^[\d.]+$/.test(t.replace(/,/g,''))?'':t.slice(0,200)};
}
