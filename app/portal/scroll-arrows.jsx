'use client';
import {useRef} from 'react';
// Two small arrows, top right of a wide table: ◀ jumps to the first column, ▶ to the last (Actions). Put it right before the `.table-scroll` it controls.
export default function ScrollArrows(){
 const ref=useRef(null);
 const go=end=>{const el=ref.current?.nextElementSibling;if(el&&el.scrollTo)el.scrollTo({left:end?el.scrollWidth:0,behavior:'smooth'})};
 return <div className="sc-arrows" ref={ref}><button type="button" aria-label="Scroll to the first column" title="Scroll left" onClick={()=>go(false)}>◀</button><button type="button" aria-label="Scroll to the last column" title="Scroll right, to the end" onClick={()=>go(true)}>▶</button></div>;
}
