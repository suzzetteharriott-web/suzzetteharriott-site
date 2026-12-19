const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const fromHtml=process.argv[2]||require('node:path').resolve(__dirname,'../docs/clarity-room/index.html');
let script=fs.readFileSync(fromHtml,'utf8');
if(script.includes('<html')){const i=script.indexOf('<script>/* The Clarity Room: secure sign-in');script=script.slice(i+8,script.indexOf('</script>',i));}
script=script.replace('\nstartAuth();\n})();','\nenter=async()=>{state.entered++}; globalThis.test={startAuth,showSignIn,showForgot,showEmailCode,showRequestEmail,showReset,marker:()=>recoveryUser};\n})();');
assert(script.includes('globalThis.test='));
function mount(opts={}){
 const nodes=new Map(),calls=[],state={entered:0,session:opts.session||null,verifyFail:false,requestFail:false},store=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}};
 const sessionStorage=store();if(opts.marker)sessionStorage.setItem('cr-recovery-user',opts.marker);
 const localStorage=opts.localStorage||store();if(opts.invite)localStorage.setItem('cr-invite',opts.invite);
 const el=()=>({value:'',textContent:'',disabled:false,focus(){},setAttribute(){},appendChild(x){nodes.set('err',x)}});
 const body=el();let html='';Object.defineProperty(body,'innerHTML',{get(){return html},set(h){html=h;nodes.clear();nodes.set('crBody',body);for(const m of h.matchAll(/<[^>]+ id="([^"]+)"[^>]*>/g)){let n=el(),val=m[0].match(/\bvalue="([^"]*)"/);if(val)n.value=val[1];nodes.set(m[1],n)}}});
 body.querySelector=(s)=>s==='.cr-err'?nodes.get('err')||null:s.startsWith('#')?nodes.get(s.slice(1))||null:[...nodes.values()][1];nodes.set('crBody',body);
 let listener;const blank=async()=>({data:{session:state.session},error:null});
 const auth={onAuthStateChange(fn){listener=fn},getSession:blank,resetPasswordForEmail:async(email,options)=>{calls.push(['request',email,options]);return {error:state.requestFail?{message:'Network failed'}:null}},resend:async(arg)=>{calls.push(['resend',arg]);return {error:state.requestFail?{message:'Network failed'}:null}},verifyOtp:async(arg)=>{calls.push(['verify',arg]);if(state.verifyFail)return {data:null,error:{message:'Token expired'}};state.session={user:{id:'test-user',email:'client@example.invalid'},access_token:'x.'+Buffer.from(JSON.stringify({session_id:'fixture-session'})).toString('base64url')+'.x'};if(arg.type==='recovery')listener('PASSWORD_RECOVERY',state.session);return {data:{session:state.session},error:null}},updateUser:async(arg)=>{calls.push(['update',arg]);return {error:state.updateError||null}},signOut:async()=>{calls.push(['sign-out']);state.session=null;listener('SIGNED_OUT',null);return {error:null}},signInWithPassword:async()=>{state.session={user:{id:'test-user',email:'client@example.invalid'},access_token:'x.'+Buffer.from(JSON.stringify({session_id:'fixture-session'})).toString('base64url')+'.x'};return {error:null}}};
 const location={origin:'https://example.invalid',pathname:'/clarity-room/',hash:opts.hash||'',search:opts.search||'',replace(){}};
 const history={replaceState(_,_2,url){const u=new URL(url);location.hash=u.hash;location.search=u.search}};
 const ctx={document:{addEventListener(){},getElementById:id=>nodes.get(id),createElement:el},URL,URLSearchParams,location,history,localStorage,sessionStorage,supabase:{createClient:()=>({auth})},window:{},state,atob, setTimeout:()=>0,addEventListener(){},console};
 vm.createContext(ctx);vm.runInContext(script,ctx);
 const test=ctx.test;
 return {state,calls,test,body,localStorage,sessionStorage,listener,loc:location,node:(id)=>nodes.get(id),text:()=>body.innerHTML,err:()=>nodes.get('err')?.textContent,click:async(id)=>nodes.get(id).onclick(),submit:async(id)=>nodes.get(id).onsubmit({preventDefault(){}})}
}
(async()=>{
 let a=mount();await a.test.startAuth();assert.match(a.text(),/Welcome back/);await a.click('inForgot');assert.match(a.text(),/Reset your password/);
 a.node('fgE').value='invalid';await a.submit('fFg');assert.equal(a.calls.length,0);assert.match(a.err(),/email address/);
 a.node('fgE').value='client@example.invalid';await a.submit('fFg');assert.equal(a.calls[0][0],'request');assert.match(a.text(),/Verify your password reset/);assert.match(a.text(),/link instead/);
 await a.click('otpResend');assert.equal(a.calls.length,1);assert.match(a.err(),/one minute/);
 a.state.verifyFail=true;a.node('otpCode').value='123456';await a.submit('fOtp');assert.match(a.err(),/incorrect, expired or already used/);assert.equal(a.state.entered,0);assert.equal(a.test.marker(),null);
 a.state.verifyFail=false;await a.submit('fOtp');assert.equal(a.calls.at(-1)[1].type,'recovery');assert.match(a.text(),/Choose your password/);assert.equal(a.test.marker(),'test-user');
 a.node('rsP').value='Test-only-long-password';a.node('rsP2').value='mismatch';await a.submit('fRs');assert.match(a.err(),/do not match/);
 a.node('rsP2').value='Test-only-long-password';await a.submit('fRs');assert.equal(a.calls.filter(c=>c[0]==='update').length,1);assert.equal(a.calls.at(-1)[0],'sign-out');assert.equal(a.state.entered,0);assert.match(a.text(),/Your new password was saved/);assert.equal(a.test.marker(),null);a.node('inP').value='Test-only-long-password';await a.submit('fIn');assert.equal(a.state.entered,1);
 let c=mount();c.test.showRequestEmail('confirmation','client@example.invalid');await c.submit('fFg');assert.equal(c.calls[0][1].type,'signup');assert.match(c.text(),/Confirm your email/);c.node('otpCode').value='123456';await c.submit('fOtp');assert.equal(c.calls.at(-1)[1].type,'email');assert.equal(c.state.entered,1);
 let d=mount({search:'?reset=1',session:{user:{id:'different-signed-in-user'}}});await d.test.startAuth();assert.match(d.text(),/Verify your password reset/);assert.equal(d.test.marker(),null);
 let e=mount({search:'?password-recovery=1',session:{user:{id:'test-user'}},marker:'test-user'});await e.test.startAuth();assert.match(e.text(),/Choose your password/);
 e.state.session={user:{id:'different-user'}};e.node('rsP').value=e.node('rsP2').value='Test-only-password';await e.submit('fRs');assert.match(e.text(),/Reset your password/);assert.equal(e.calls.filter(c=>c[0]==='update').length,0);
 let f=mount({search:'?reset=1',hash:'#error=access_denied&error_code=otp_expired',session:{user:{id:'test-user'}}});await f.test.startAuth();assert.match(f.text(),/no longer valid/);assert.equal(f.state.entered,0);
 let g=mount({search:'?reset=1',session:{user:{id:'test-user'}},hash:'#type=recovery&access_token=test'});g.listener('PASSWORD_RECOVERY',g.state.session);await g.test.startAuth();assert.match(g.text(),/Choose your password/);
 let h=mount({search:'?recover=code'});await h.test.startAuth();assert.match(h.text(),/Verify your password reset/);
 let i=mount({search:'?confirm=code'});await i.test.startAuth();assert.match(i.text(),/Confirm your email/);
 let j=mount();j.state.requestFail=true;j.test.showForgot('client@example.invalid');await j.submit('fFg');assert.match(j.err(),/could not connect/i);assert.equal(j.node('fgGo').disabled,false);
 // A code accepted in one tab must not turn into ordinary login in another tab.
 let k=mount();k.test.showForgot('client@example.invalid');await k.submit('fFg');
 let early=mount({localStorage:k.localStorage,session:{user:{id:'test-user',email:'client@example.invalid'}}});await early.test.startAuth();assert.match(early.text(),/Verify your password reset/);assert.equal(early.state.entered,0);
 // Reopening the confirmation route must not turn a pending reset into a confirmation sign-in.
 let wrong=mount({localStorage:k.localStorage,search:'?confirm=code'});await wrong.test.startAuth();wrong.node('otpEmail').value='client@example.invalid';wrong.node('otpCode').value='123456';await wrong.submit('fOtp');assert.equal(wrong.calls.at(-1)[1].type,'recovery');assert.equal(wrong.state.entered,0);assert.match(wrong.text(),/Choose your password/);
 let reopened=mount({localStorage:k.localStorage,session:wrong.state.session});await reopened.test.startAuth();assert.match(reopened.text(),/Choose your password/);assert.equal(reopened.state.entered,0);reopened.node('rsP').value=reopened.node('rsP2').value='Test-only-new-password';await reopened.submit('fRs');assert.match(reopened.text(),/Your new password was saved/);assert.equal(reopened.state.entered,0);assert.equal(reopened.localStorage.getItem('cr-recovery-intent-v2'),null);
 // The provider confirms the submitted password equals the existing password.
 let reuse=mount({search:'?password-recovery=1',session:{user:{id:'test-user',email:'client@example.invalid'}},marker:'test-user'});await reuse.test.startAuth();reuse.state.updateError={code:'same_password',message:'New password should be different from the old password.'};reuse.node('rsP').value=reuse.node('rsP2').value='Test-existing-password';await reuse.submit('fRs');assert.match(reuse.text(),/Your current password has been kept/);assert.equal(reuse.calls.at(-1)[0],'sign-out');assert.equal(reuse.state.entered,0);reuse.node('inP').value='Test-existing-password';await reuse.submit('fIn');assert.equal(reuse.state.entered,1);
 // The older client can deliver the exact same-password message without an error code.
 let legacy=mount({session:{user:{id:'test-user',email:'client@example.invalid'}},marker:'test-user'});await legacy.test.startAuth();legacy.state.updateError={message:'New password should be different from the old password.'};legacy.node('rsP').value=legacy.node('rsP2').value='TwelveChr!19';assert.equal(legacy.node('rsP').value.length,12);await legacy.submit('fRs');assert.match(legacy.text(),/Your current password has been kept/);assert.equal(legacy.calls.at(-1)[0],'sign-out');
 // An actual minimum-length rejection remains a length rejection, using the actual server requirement.
 let length=mount({session:{user:{id:'test-user',email:'client@example.invalid'}},marker:'test-user'});await length.test.startAuth();length.state.updateError={code:'weak_password',message:'Password should be at least 14 characters.'};length.node('rsP').value=length.node('rsP2').value='TwelveChr!19';await length.submit('fRs');assert.match(length.err(),/14 characters/);assert.equal(length.calls.filter(c=>c[0]==='sign-out').length,0);
 // Unrelated failures must not be treated as success.
 let denied=mount({session:{user:{id:'test-user',email:'client@example.invalid'}},marker:'test-user'});await denied.test.startAuth();denied.state.updateError={code:'weak_password',message:'Password is too weak'};denied.node('rsP').value=denied.node('rsP2').value='Test-weak-password';await denied.submit('fRs');assert.match(denied.err(),/too weak/);assert.match(denied.text(),/Choose your password/);assert.equal(denied.calls.filter(c=>c[0]==='sign-out').length,0);assert.equal(denied.state.entered,0);
 console.log('PASS: keep-current-password handling, unrelated auth errors, password recovery is two-step, survives refresh and separate tabs, never enters the room before a new password is saved, requires password sign-in afterwards, and preserves confirmation, error and stale-link handling.');
})().catch(e=>{console.error(e);process.exit(1)});