const API='/api';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initials=s=>String(s||'OC').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();
let currentUser=null, profile=null, portfolio=[], activeView='feed', feedCache=[];
async function api(path,opts={}) {
 const r=await fetch(API+path,{credentials:'same-origin',headers:{'Content-Type':'application/json',...(opts.headers||{})},...opts});
 const data=await r.json().catch(()=>({}));
 if(!r.ok) throw new Error(data.error||'Request failed ('+r.status+')');
 return data;
}
function toast(message,error=false){const t=$('#toast');t.textContent=message;t.style.background=error?'#9f2f38':'#173f86';t.classList.remove('hidden');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.add('hidden'),3000)}
function avatar(name,url,size='w-11 h-11'){return url?'<div class="avatar '+size+'"><img src="'+esc(url)+'" alt=""></div>':'<div class="avatar '+size+'">'+esc(initials(name))+'</div>'}
function setView(view){
 activeView=view;
 document.querySelectorAll('.view').forEach(x=>x.classList.add('hidden'));
 const el=$('#view-'+view);if(el)el.classList.remove('hidden');
 document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===view));
 if(view==='profile')loadProfile();
 if(view==='feed')loadFeed();
 if(view==='network')loadPeople($('#peopleSearch')?.value||'');
 if(view==='research')loadResearch($('#researchSearch')?.value||'');
 if(view==='opportunities')loadOpportunities();
}
function showModal(title,html){$('#modalTitle').textContent=title;$('#modalBody').innerHTML=html;$('#modal').classList.remove('hidden')}
function closeModal(){$('#modal').classList.add('hidden')}
function profileProgress(p){
 if(!p)return 8;const fields=['full_name','headline','institution','department','designation','location','about','skills','research_interests'];return Math.round(fields.filter(k=>Array.isArray(p[k])?p[k].length>0:!!p[k]).length/fields.length*100);
}
function updateIdentity(){
 const p=profile||{},name=p.full_name||currentUser?.name||'OrgConnect Member';
 $('#userLabel').textContent=name;$('#signInBtn').classList.add('hidden');$('#signOutBtn').classList.remove('hidden');
 $('#sideName').textContent=name;$('#sideHeadline').textContent=p.headline||'Add your professional headline';
 $('#sideAvatar').innerHTML=p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="">':esc(initials(name));
 $('#postAvatar').innerHTML=p.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="">':esc(initials(name));
 const pct=profileProgress(p);$('#profileProgress').style.width=pct+'%';$('#progressText').textContent='Profile completeness · '+pct+'%';
}
function showOnboarding(){
 const html='<form id="onboardForm" class="space-y-4">'+
 '<p class="text-sm text-slate-500">Choose the profile type that best describes you. You can edit these details any time.</p>'+
 '<div class="grid sm:grid-cols-3 gap-3"><label class="border rounded-xl p-3 cursor-pointer"><input type="radio" name="account_type" value="student" checked> <b class="ml-1">Student</b><div class="text-xs text-slate-500 mt-1">Build a skills and project portfolio</div></label><label class="border rounded-xl p-3 cursor-pointer"><input type="radio" name="account_type" value="professional"> <b class="ml-1">Employed</b><div class="text-xs text-slate-500 mt-1">Showcase professional experience</div></label><label class="border rounded-xl p-3 cursor-pointer"><input type="radio" name="account_type" value="research_scholar"> <b class="ml-1">Research scholar</b><div class="text-xs text-slate-500 mt-1">Highlight research and publications</div></label></div>'+
 '<div class="grid sm:grid-cols-2 gap-3">'+
 '<label class="text-sm font-semibold">Full name<input name="full_name" required class="field mt-1" value="'+esc(currentUser?.name||'')+'"></label>'+
 '<label class="text-sm font-semibold">Headline<input name="headline" class="field mt-1" placeholder="e.g. B.Tech CSE student | AI enthusiast"></label>'+
 '<label class="text-sm font-semibold">Institution / Organization<input name="institution" class="field mt-1" placeholder="University or company"></label>'+
 '<label class="text-sm font-semibold">Department<input name="department" class="field mt-1" placeholder="Department / Branch"></label>'+
 '<label class="text-sm font-semibold">Designation / Year<input name="designation" class="field mt-1" placeholder="3rd Year / Assistant Professor"></label>'+
 '<label class="text-sm font-semibold">Location<input name="location" class="field mt-1" placeholder="City, Country"></label></div>'+
 '<label class="text-sm font-semibold block">About you<textarea name="about" class="field mt-1" rows="3" placeholder="A short introduction"></textarea></label>'+
 '<button class="btn btn-primary w-full">Create my OrgConnect profile</button></form>';
 showModal('Set up your profile',html);
 $('#onboardForm').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.currentTarget),v=Object.fromEntries(f.entries());try{const r=await api('/profile',{method:'POST',body:JSON.stringify(v)});profile=r.profile;updateIdentity();closeModal();toast('Your profile is ready.');setView('feed')}catch(err){toast(err.message,true)}});
}
async function loadProfile(){
 try{
  const [pr,po]=await Promise.all([api('/profile'),api('/portfolio')]);
  profile=pr.profile;portfolio=po.items||[];
  updateIdentity();
  if(!profile){$('#profileCard').innerHTML='<div class="text-center py-8"><h3 class="font-bold text-lg">Your professional story starts here</h3><p class="text-slate-500 text-sm mt-2">Complete your profile to become discoverable.</p><button id="startProfile" class="btn btn-primary mt-4">Create profile</button></div>';$('#startProfile').onclick=showOnboarding;renderPortfolio();return}
  const p=profile;
  $('#profileCard').innerHTML='<div class="flex flex-wrap items-start gap-4">'+avatar(p.full_name,p.avatar_url,'w-20 h-20')+'<div class="flex-1 min-w-[220px]"><h2 class="text-xl font-extrabold">'+esc(p.full_name)+'</h2><p class="brand font-semibold text-sm mt-1">'+esc(p.headline||p.designation||'')+'</p><p class="text-sm text-slate-500 mt-1">'+esc([p.department,p.institution].filter(Boolean).join(' · '))+'</p><p class="text-xs text-slate-400 mt-1">'+esc(p.location||'')+'</p></div><span class="pill">'+esc(p.account_type.replace('_',' '))+'</span></div>'+
  (p.about?'<p class="text-sm leading-7 text-slate-600 mt-5">'+esc(p.about)+'</p>':'<p class="text-sm text-slate-400 mt-5">Add an About section to introduce your work and interests.</p>')+
  '<div class="flex flex-wrap gap-2 mt-4">'+(p.skills||[]).map(x=>'<span class="pill">'+esc(x)+'</span>').join('')+'</div>'+
  '<div class="border-t mt-5 pt-4 grid sm:grid-cols-2 gap-3 text-sm">'+(p.website?'<a class="brand" href="'+esc(p.website)+'" target="_blank" rel="noopener">Personal website ↗</a>':'')+(p.linkedin_url?'<a class="brand" href="'+esc(p.linkedin_url)+'" target="_blank" rel="noopener">LinkedIn profile ↗</a>':'')+'</div>';
  renderPortfolio();
 }catch(err){$('#profileCard').textContent=err.message}
}
function renderPortfolio(){
 const counts={};portfolio.forEach(x=>counts[x.item_type]=(counts[x.item_type]||0)+1);
 const stats=[['Publications',counts.publication||0],['Patents',counts.patent||0],['Books',counts.book||0],['Projects',counts.project||0]];
 $('#portfolioStats').innerHTML=stats.map(([k,v])=>'<div class="rounded-xl bg-slate-50 p-3"><div class="text-2xl font-extrabold brand">'+v+'</div><div class="text-xs text-slate-500">'+k+'</div></div>').join('');
 const extra=[['Certifications',counts.certification||0],['FDPs',counts.fdp||0],['Awards',counts.award||0],['Responsibilities',counts.responsibility||0]];
 $('#snapshot').innerHTML=stats.concat(extra).map(([k,v])=>'<div class="bg-slate-50 p-3 rounded-xl"><div class="text-xl font-extrabold brand">'+v+'</div><div class="text-xs text-slate-500">'+k+'</div></div>').join('');
 $('#portfolioList').innerHTML=portfolio.length?portfolio.map(item=>{
  const d=item.details||{};const lines=Object.entries(d).filter(([k,v])=>v).slice(0,5).map(([k,v])=>'<span class="text-xs text-slate-500">'+esc(k.replace(/_/g,' '))+': '+esc(v)+'</span>').join('<span class="text-slate-300">·</span>');
  return '<article class="border border-slate-200 rounded-xl p-4"><div class="flex gap-3 justify-between"><div class="min-w-0"><div class="flex flex-wrap items-center gap-2"><span class="pill">'+esc(item.item_type)+'</span><span class="text-[11px] text-amber-700 bg-amber-50 rounded-full px-2 py-1">Self-declared</span></div><h3 class="font-bold mt-2">'+esc(item.title)+'</h3><div class="flex flex-wrap gap-x-2 gap-y-1 mt-2">'+lines+'</div></div><button class="text-slate-400 hover:text-red-600 text-sm" data-delete-item="'+item.id+'">Delete</button></div></article>';
 }).join(''):'<div class="text-sm text-slate-500 text-center py-8 border border-dashed rounded-xl">No portfolio entries yet. Add a publication, patent, book, project or other achievement.</div>';
 document.querySelectorAll('[data-delete-item]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this portfolio record?'))return;try{await api('/portfolio',{method:'DELETE',body:JSON.stringify({id:Number(b.dataset.deleteItem)})});portfolio=portfolio.filter(x=>x.id!==Number(b.dataset.deleteItem));renderPortfolio();toast('Record deleted.')}catch(e){toast(e.message,true)}});
}
function openEditProfile(){
 const p=profile||{},arr=x=>Array.isArray(x)?x.join(', '):(x||'');
 showModal('Edit professional profile','<form id="editProfileForm" class="space-y-3"><div class="grid sm:grid-cols-2 gap-3">'+
 field('Full name','full_name',p.full_name,'text',true)+field('Profile type','account_type',p.account_type||'professional','select')+
 field('Professional headline','headline',p.headline)+field('Designation','designation',p.designation)+
 field('Institution / Organization','institution',p.institution)+field('Department','department',p.department)+
 field('Location','location',p.location)+field('Profile photo URL','avatar_url',p.avatar_url)+
 field('Personal website','website',p.website)+field('LinkedIn URL','linkedin_url',p.linkedin_url)+
 '<label class="text-sm font-semibold sm:col-span-2">Skills (comma separated)<input class="field mt-1" name="skills" value="'+esc(arr(p.skills))+'"></label>'+
 '<label class="text-sm font-semibold sm:col-span-2">Research interests (comma separated)<input class="field mt-1" name="research_interests" value="'+esc(arr(p.research_interests))+'"></label>'+
 '<label class="text-sm font-semibold sm:col-span-2">About<textarea class="field mt-1" name="about" rows="4">'+esc(p.about||'')+'</textarea></label>'+
 '<label class="text-sm font-semibold sm:col-span-2">Profile visibility<select name="profile_visibility" class="field mt-1"><option value="public" '+(p.profile_visibility==='public'?'selected':'')+'>Public</option><option value="connections" '+(p.profile_visibility==='connections'?'selected':'')+'>Connections only</option><option value="private" '+(p.profile_visibility==='private'?'selected':'')+'>Private</option></select></label></div>'+
 '<button class="btn btn-primary w-full">Save profile</button></form>');
 $('#editProfileForm').addEventListener('submit',async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget).entries());v.skills=v.skills.split(',').map(x=>x.trim()).filter(Boolean);v.research_interests=v.research_interests.split(',').map(x=>x.trim()).filter(Boolean);try{const r=await api('/profile',{method:'POST',body:JSON.stringify(v)});profile=r.profile;updateIdentity();closeModal();await loadProfile();toast('Profile updated.')}catch(err){toast(err.message,true)}});
}
function field(label,name,value='',type='text',required=false){
 if(type==='select')return '<label class="text-sm font-semibold">'+label+'<select class="field mt-1" name="'+name+'"><option value="student" '+(value==='student'?'selected':'')+'>Student</option><option value="professional" '+(value==='professional'?'selected':'')+'>Employed / Professional</option><option value="research_scholar" '+(value==='research_scholar'?'selected':'')+'>Research Scholar</option></select></label>';
 return '<label class="text-sm font-semibold">'+label+'<input class="field mt-1" name="'+name+'" type="'+type+'" value="'+esc(value||'')+'" '+(required?'required':'')+'></label>';
}
function openAddPortfolio(){
 const types=[['publication','Research publication'],['patent','Patent / IP'],['book','Book / Book chapter'],['project','Project / Grant'],['certification','Certification / Online course'],['fdp','Faculty development programme'],['workshop','Workshop'],['award','Award / Recognition'],['consultancy','Consultancy / Industry collaboration'],['responsibility','Academic responsibility'],['conference','Conference / Invited talk'],['membership','Professional membership'],['internship','Internship'],['achievement','Other achievement']];
 showModal('Add to your portfolio','<form id="portfolioForm" class="space-y-3"><div class="grid sm:grid-cols-2 gap-3"><label class="text-sm font-semibold">Category<select id="itemType" name="item_type" class="field mt-1">'+types.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select></label>'+field('Title','title','')+
 field('Journal / Organizer / Publisher','organization')+field('Year / Date','year')+field('DOI / Patent / Certificate ID','identifier')+
 field('Indexing / Status / Role','classification')+field('Evidence or source URL','evidence_url')+
 '<label class="text-sm font-semibold">Description / Abstract<textarea name="description" class="field mt-1" rows="3"></textarea></label>'+
 '<label class="text-sm font-semibold">Visibility<select class="field mt-1" name="visibility"><option value="public">Public</option><option value="connections">Connections only</option><option value="private">Private</option></select></label></div>'+
 '<p class="text-xs text-slate-500">New entries are marked Self-declared until independently reviewed. Do not label indexing or patent status as verified without evidence.</p><button class="btn btn-primary w-full">Save portfolio entry</button></form>');
 $('#portfolioForm').addEventListener('submit',async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget).entries());const details={};for(const k of ['organization','year','identifier','classification','evidence_url','description'])if(v[k])details[k]=v[k];try{await api('/portfolio',{method:'POST',body:JSON.stringify({item_type:v.item_type,title:v.title,details,visibility:v.visibility})});closeModal();await loadProfile();toast('Achievement added to your portfolio.')}catch(err){toast(err.message,true)}});
}
function renderFeed(posts){
 feedCache=posts||[];
 $('#feedList').innerHTML=feedCache.length?feedCache.map(p=>'<article class="card p-4 md:p-5"><div class="flex gap-3">'+avatar(p.author_name,p.avatar_url)+'<div class="min-w-0 flex-1"><div class="font-bold text-sm">'+esc(p.author_name)+'</div><div class="text-xs text-slate-500">'+esc(p.author_headline||'OrgConnect member')+(p.institution?' · '+esc(p.institution):'')+'</div><div class="text-[11px] text-slate-400 mt-1">'+new Date(p.created_at).toLocaleString()+' · '+esc(p.category)+'</div></div><button class="text-slate-400">•••</button></div><p class="text-sm leading-7 whitespace-pre-wrap mt-4">'+esc(p.body)+'</p><div class="flex items-center justify-between text-xs text-slate-400 border-b border-slate-100 py-3 mt-2"><span>'+p.likes_count+' appreciations</span><span>'+p.comments_count+' comments</span></div><div class="flex gap-2 pt-3"><button data-like="'+p.id+'" class="flex-1 rounded-lg py-2 text-sm font-bold '+(p.liked?'text-blue-700 bg-blue-50':'text-slate-500 hover:bg-slate-50')+'">'+(p.liked?'♥ Appreciated':'♡ Appreciate')+'</button><button data-comment-toggle="'+p.id+'" class="flex-1 rounded-lg py-2 text-sm font-bold text-slate-500 hover:bg-slate-50">Comment</button></div><div id="comments-'+p.id+'" class="hidden mt-3"><form data-comment-form="'+p.id+'" class="flex gap-2"><input class="field text-sm" name="body" placeholder="Add a constructive comment..." required><button class="btn btn-light">Send</button></form></div></article>').join(''):'<div class="card p-8 text-center text-sm text-slate-500">Your feed is ready. Be the first to share an academic update.</div>';
 document.querySelectorAll('[data-like]').forEach(b=>b.onclick=async()=>{try{const r=await api('/feed',{method:'POST',body:JSON.stringify({action:'like',post_id:Number(b.dataset.like)})});const p=feedCache.find(x=>x.id===Number(b.dataset.like));p.liked=r.liked;p.likes_count=r.likes_count;renderFeed(feedCache)}catch(e){toast(e.message,true)}});
 document.querySelectorAll('[data-comment-toggle]').forEach(b=>b.onclick=()=>$('#comments-'+b.dataset.commentToggle).classList.toggle('hidden'));
 document.querySelectorAll('[data-comment-form]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();const id=Number(f.dataset.commentForm),body=new FormData(f).get('body');try{await api('/feed',{method:'POST',body:JSON.stringify({action:'comment',post_id:id,body})});toast('Comment added.');loadFeed()}catch(err){toast(err.message,true)}});
}
async function loadFeed(){try{const r=await api('/feed');renderFeed(r.posts)}catch(e){$('#feedList').innerHTML='<div class="card p-5 text-sm text-red-600">'+esc(e.message)+'</div>'}}
async function loadPeople(q=''){
 try{
  const [r,n]=await Promise.all([api('/people?q='+encodeURIComponent(q)),api('/network')]);
  const panel=$('#networkRequests'), incoming=n.incoming||[], outgoing=n.outgoing||[], connected=n.connections||[];
  const reqHtml=incoming.map(p=>'<div class="flex items-center gap-3 py-3 border-b last:border-0"><div class="avatar w-10 h-10">'+esc(initials(p.full_name))+'</div><div class="min-w-0 flex-1"><div class="font-bold text-sm">'+esc(p.full_name)+'</div><div class="text-xs text-slate-500">'+esc(p.headline||p.institution||'OrgConnect member')+'</div></div><button data-accept="'+p.id+'" class="btn btn-primary text-xs">Accept</button><button data-reject="'+p.id+'" class="btn btn-outline text-xs">Decline</button></div>').join('');
  const connectedHtml=connected.length?'<div class="mt-4"><div class="eyebrow mb-2">Your connections · '+connected.length+'</div><div class="flex flex-wrap gap-2">'+connected.slice(0,8).map(p=>'<span class="pill">'+esc(p.full_name)+'</span>').join('')+'</div></div>':'';
  const outgoingHtml=outgoing.length?'<div class="text-xs text-slate-500 mt-3">Pending requests sent: '+outgoing.map(p=>esc(p.full_name)).join(', ')+'</div>':'';
  panel.innerHTML=(incoming.length?'<div class="font-bold">Connection requests · '+incoming.length+'</div>'+reqHtml:'<div class="font-bold">Connection requests</div><p class="text-xs text-slate-500 mt-1">No pending requests at the moment.</p>')+connectedHtml+outgoingHtml;
  panel.classList.remove('hidden');
  panel.querySelectorAll('[data-accept]').forEach(b=>b.onclick=async()=>{try{await api('/network',{method:'POST',body:JSON.stringify({action:'accept',id:Number(b.dataset.accept)})});toast('Connection accepted.');loadPeople($('#peopleSearch').value)}catch(e){toast(e.message,true)}});
  panel.querySelectorAll('[data-reject]').forEach(b=>b.onclick=async()=>{try{await api('/network',{method:'POST',body:JSON.stringify({action:'reject',id:Number(b.dataset.reject)})});toast('Request declined.');loadPeople($('#peopleSearch').value)}catch(e){toast(e.message,true)}});
  $('#peopleList').innerHTML=r.people.length?r.people.map(p=>'<article class="card p-4"><div class="flex gap-3">'+avatar(p.full_name,p.avatar_url)+'<div class="min-w-0 flex-1"><div class="font-bold">'+esc(p.full_name)+'</div><div class="text-xs text-slate-500">'+esc(p.headline||p.designation||'')+'</div><div class="text-xs text-slate-400 mt-1">'+esc(p.institution||'')+'</div><div class="text-xs text-slate-400">'+esc(p.location||'')+'</div><div class="flex flex-wrap gap-1 mt-2">'+(p.skills||[]).slice(0,3).map(x=>'<span class="pill">'+esc(x)+'</span>').join('')+'</div><button data-connect="'+esc(p.user_id)+'" class="btn btn-light text-xs mt-3" '+(p.connection_status!=='none'?'disabled':'')+'>'+(p.connection_status==='accepted'?'Connected':p.connection_status==='pending'?'Request sent':'Connect')+'</button></div></div></article>').join(''):'<div class="card p-6 text-sm text-slate-500 md:col-span-2">No public profiles match that search yet. Complete your profile so others can discover you.</div>';
  document.querySelectorAll('[data-connect]').forEach(b=>b.onclick=async()=>{try{const z=await api('/people',{method:'POST',body:JSON.stringify({action:'connect',user_id:b.dataset.connect})});toast(z.status==='accepted'?'You are now connected.':'Connection request sent.');loadPeople($('#peopleSearch').value)}catch(e){toast(e.message,true)}});
 }catch(e){$('#peopleList').textContent=e.message}
}
async function loadResearch(q=''){
 try{const r=await api('/discover?q='+encodeURIComponent(q));$('#researchList').innerHTML=r.items.length?r.items.map(x=>'<article class="card p-4"><div class="flex justify-between gap-3"><span class="pill">'+esc(x.item_type)+'</span><span class="text-[11px] text-slate-400">'+esc(x.verification_status.replace('_',' '))+'</span></div><h3 class="font-bold mt-2">'+esc(x.title)+'</h3><p class="text-xs text-slate-500 mt-1">'+esc(x.author_name)+' · '+esc(x.institution||'')+'</p><p class="text-sm text-slate-600 mt-3">'+esc((x.details||{}).description||'')+'</p><div class="text-xs text-slate-400 mt-2">'+esc((x.details||{}).classification||'')+' '+esc((x.details||{}).year||'')+'</div></article>').join(''):'<div class="card p-6 text-sm text-slate-500">No public research records found. Portfolio records marked public appear here.</div>'}
 catch(e){$('#researchList').textContent=e.message}
}
async function loadOpportunities(){
 try{const r=await api('/opportunities');$('#opportunitiesList').innerHTML=r.opportunities.length?r.opportunities.map(o=>'<article class="card p-5"><div class="flex flex-wrap justify-between gap-2"><span class="pill">'+esc(o.category)+'</span><span class="text-xs text-slate-400">'+(o.deadline?'Deadline: '+esc(o.deadline):'Open listing')+'</span></div><h3 class="font-extrabold text-lg mt-2">'+esc(o.title)+'</h3><p class="text-sm text-slate-500">'+esc(o.organization)+' · '+esc(o.location||'Location not specified')+'</p><p class="text-sm text-slate-600 leading-6 mt-3">'+esc(o.description||'')+'</p><div class="flex items-center justify-between mt-4"><span class="text-xs text-slate-400">Posted by '+esc(o.author_name)+'</span>'+(o.application_url?'<a class="btn btn-light text-sm" href="'+esc(o.application_url)+'" target="_blank" rel="noopener">View opportunity ↗</a>':'')+'</div></article>').join(''):'<div class="card p-6 text-sm text-slate-500">No opportunities have been posted yet.</div>'}
 catch(e){$('#opportunitiesList').textContent=e.message}
}
function openOpportunity(){
 showModal('Post an opportunity','<form id="opportunityForm" class="space-y-3"><div class="grid sm:grid-cols-2 gap-3">'+field('Opportunity title','title')+field('Institution / Organization','organization')+
 '<label class="text-sm font-semibold">Category<select class="field mt-1" name="category">'+['Internship','Faculty Recruitment','PhD Opportunity','Postdoctoral Position','Research Assistant','Industry Job','Research Collaboration','Consultancy','Fellowship','Scholarship'].map(x=>'<option>'+x+'</option>').join('')+'</select></label>'+field('Location','location')+field('Application deadline','deadline','', 'date')+field('Application URL','application_url','url')+
 '<label class="text-sm font-semibold sm:col-span-2">Description and eligibility<textarea class="field mt-1" name="description" rows="4"></textarea></label></div><button class="btn btn-primary w-full">Publish opportunity</button></form>');
 $('#opportunityForm').onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget).entries());try{await api('/opportunities',{method:'POST',body:JSON.stringify(v)});closeModal();loadOpportunities();toast('Opportunity published.')}catch(err){toast(err.message,true)}};
}
$('#postForm').onsubmit=async e=>{e.preventDefault();const body=$('#postBody').value.trim();if(!body)return;try{await api('/feed',{method:'POST',body:JSON.stringify({body,category:$('#postCategory').value})});$('#postBody').value='';toast('Your update has been published.');loadFeed()}catch(err){toast(err.message,true)}};
document.querySelectorAll('[data-view]').forEach(x=>x.addEventListener('click',e=>{e.preventDefault();setView(x.dataset.view)}));
$('#editProfileBtn').onclick=openEditProfile;$('#addPortfolioBtn').onclick=openAddPortfolio;$('#addOpportunityBtn').onclick=openOpportunity;$('#modalClose').onclick=closeModal;
$('#modal').addEventListener('click',e=>{if(e.target===$('#modal'))closeModal()});
$('#signOutBtn').onclick=async()=>{try{await hatchable.auth.signOut();location.href='/'}catch(e){toast(e.message,true)}};
let searchTimer;$('#peopleSearch')?.addEventListener('input',e=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>loadPeople(e.target.value),250)});
$('#researchSearch')?.addEventListener('input',e=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>loadResearch(e.target.value),250)});
$('#globalSearch')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();setView('network');$('#peopleSearch').value=e.target.value;loadPeople(e.target.value)}});
(async function init(){
 try{const s=await hatchable.auth.getSession();currentUser=s&&s.user;if(!currentUser){$('#landing').classList.remove('hidden');return}
 $('#landing').classList.add('hidden');$('#appShell').classList.remove('hidden');
 try{const r=await api('/profile');profile=r.profile;updateIdentity();if(!profile){showOnboarding()}else{loadFeed()}}catch(e){toast(e.message,true)}
 }catch(e){$('#landing').classList.remove('hidden')}
})();