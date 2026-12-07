// Shared transport and signature pad, based on the verified C signing system V07.
function createAttendanceSigningV07(API,onError){
 const $=id=>document.getElementById(id);
 let busy=false,pending=null,strokes=[],stroke=null,pointer=null;
 const canvas=$('canvas'),ctx=canvas.getContext('2d');
 const notice=onError;
 async function rpc(action,payload){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
 try{
  const response=await fetch(API,{method:'POST',mode:'cors',credentials:'omit',redirect:'follow',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,payload}),signal:controller.signal});
  if(!response.ok)throw Error('服務暫時無法連線，請重試。 / Service unavailable. Please retry.');
  let result;try{result=await response.json();}catch(e){throw Error('伺服器回應不正確，請聯繫講師。 / Invalid response. Contact the instructor.');}
  if(!result.ok)throw Error(result.error||'操作未完成 / Request failed');return result.data;
 }catch(e){if(e.name==='AbortError'||e instanceof TypeError)throw Error('連線未完成，請檢查網路後再試。 / Connection interrupted. Please retry.');throw e;}finally{clearTimeout(timer);}
}
async function run(fn){if(busy)return;busy=true;document.querySelectorAll('button').forEach(b=>b.disabled=true);try{await fn();}catch(e){notice(e.message+'\n請重試或聯繫講師。 / Retry or contact the instructor.');}finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false);}}
 function clear(){pending=null;ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#132f45';ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';strokes=[];stroke=null;pointer=null;$('consent').checked=false;}
function redrawPad(){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#132f45';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';for(const line of strokes){ctx.beginPath();line.forEach((p,i)=>i?ctx.lineTo(p[0]*canvas.width,p[1]*canvas.height):ctx.moveTo(p[0]*canvas.width,p[1]*canvas.height));ctx.stroke();}}
function resizePad(){const r=$('padArea').getBoundingClientRect();if(r.width<20||r.height<20)return;const w=Math.round(r.width),h=Math.round(r.height),oldW=canvas.width,oldH=canvas.height;if(w===oldW&&h===oldH)return;const scale=Math.min(w/oldW,h/oldH),dx=(w-oldW*scale)/2,dy=(h-oldH*scale)/2;strokes=strokes.map(line=>line.map(p=>[(p[0]*oldW*scale+dx)/w,(p[1]*oldH*scale+dy)/h]));canvas.width=w;canvas.height=h;redrawPad();}
function exportSignature(){const points=strokes.flat(),w=canvas.width,h=canvas.height;const xs=points.map(p=>p[0]*w),ys=points.map(p=>p[1]*h),left=Math.min(...xs),top=Math.min(...ys),width=Math.max(...xs)-left,height=Math.max(...ys)-top;if(width<4||height<4)throw Error('請完整簽寫姓名 / Please sign your full name');const scale=Math.min(860/width,260/height),dx=(900-width*scale)/2,dy=(300-height*scale)/2;const transformed=strokes.map(line=>line.map(p=>[(dx+(p[0]*w-left)*scale)/900,(dy+(p[1]*h-top)*scale)/300]));const out=document.createElement('canvas');out.width=900;out.height=300;const pen=out.getContext('2d');pen.fillStyle='#fff';pen.fillRect(0,0,900,300);pen.strokeStyle='#132f45';pen.lineWidth=Math.max(1.5,Math.min(5,3*scale));pen.lineCap='round';pen.lineJoin='round';for(const line of transformed){pen.beginPath();line.forEach((p,i)=>i?pen.lineTo(p[0]*900,p[1]*300):pen.moveTo(p[0]*900,p[1]*300));pen.stroke();}return {png:out.toDataURL('image/png'),strokes:transformed};}
new ResizeObserver(resizePad).observe($('padArea'));
function point(e){const r=canvas.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))];}
canvas.onpointerdown=e=>{if(busy||pointer!==null||pending)return;e.preventDefault();pointer=e.pointerId;canvas.setPointerCapture(pointer);stroke=[point(e)];strokes.push(stroke);};
canvas.onpointermove=e=>{if(e.pointerId!==pointer||!stroke)return;e.preventDefault();for(const sample of (e.getCoalescedEvents?e.getCoalescedEvents():[e])){const p=point(sample),prev=stroke[stroke.length-1];ctx.beginPath();ctx.moveTo(prev[0]*canvas.width,prev[1]*canvas.height);ctx.lineTo(p[0]*canvas.width,p[1]*canvas.height);ctx.stroke();stroke.push(p);}};
function end(e){if(e.pointerId===pointer){pointer=null;stroke=null;}}canvas.onpointerup=end;canvas.onpointercancel=end;canvas.onlostpointercapture=end;
$('clear').onclick=()=>{clear();notice('');};
 async function submit(payload){
  if(!$('consent').checked)throw Error('請勾選本人簽名確認 / Please confirm your signature');
  if(strokes.reduce((n,s)=>n+s.length,0)<12)throw Error('請完整手寫姓名 / Please sign your full name');
  if(!pending)pending=Object.assign({},payload,exportSignature(),{consent:true,requestId:crypto.randomUUID()});
  const result=await rpc('sign',pending);
  if(!result.signed||!result.signedAt)throw Error('簽名尚未確認儲存 / Signature not confirmed');
  pending=null;return result;
 }
 return {rpc,run,clear,resizePad,submit};
}
