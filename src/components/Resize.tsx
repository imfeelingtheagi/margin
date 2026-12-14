export function Resize({right=false,value,change}:{right?:boolean;value:number;change:(v:number)=>void}){
  const move=(distance:number)=>change(Math.min(440,Math.max(205,value+(right?-distance:distance))))
  return <div className={right?'resizer right':'resizer'} role="separator" tabIndex={0} aria-label={right?'Notes width':'Sidebar width'} aria-orientation="vertical" aria-valuemin={205} aria-valuemax={440} aria-valuenow={value}
    onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();move(e.key==='ArrowLeft'?-12:12)}}}
    onPointerDown={e=>{
      const node=e.currentTarget, start=e.clientX
      node.setPointerCapture(e.pointerId)
      node.onpointermove=ev=>move(ev.clientX-start)
      node.onlostpointercapture=()=>{node.onpointermove=null}
    }}/>
}
