import {db} from '../lib/platform.js';
export const access = 'user';
export const methods = ['GET','POST'];
export default async function(req,res){
 const uid=req.user.id;
 if(req.method==='GET'){
  const q=String(req.query.q||'').trim().slice(0,100),company=String(req.query.company||'').trim().slice(0,100),kind=String(req.query.type||'all'),cid=Number(req.query.community_id||0);
  const mine=await db.query('SELECT community_id FROM community_memberships WHERE user_id=$1',[uid]);
  const allowed=mine.rows.map(x=>Number(x.community_id));
  const [offers,incoming,outgoing]=await Promise.all([
   db.query(`SELECT o.id,o.community_id,o.user_id,o.company_name,o.role_title,o.work_location,o.referral_type,o.fee_amount,o.currency,o.notes,o.is_available,c.name AS community_name,p.full_name,p.headline,p.designation,p.institution,
   COALESCE((SELECT string_agg(g.name, ', ' ORDER BY g.name) FROM group_memberships gm JOIN community_groups g ON g.id=gm.group_id WHERE gm.user_id=o.user_id AND g.community_id=o.community_id),'') AS member_groups,
   (SELECT count(*)::int FROM group_memberships gm JOIN community_groups g ON g.id=gm.group_id WHERE gm.user_id=o.user_id AND g.community_id=o.community_id) AS group_count
   FROM referral_offers o JOIN communities c ON c.id=o.community_id LEFT JOIN profiles p ON p.user_id=o.user_id
   WHERE o.is_available=true AND o.community_id=ANY($1::bigint[]) AND ($2=0 OR o.community_id=$2)
   AND ($3='' OR o.company_name ILIKE $4 OR o.role_title ILIKE $4 OR p.full_name ILIKE $4 OR p.designation ILIKE $4 OR p.institution ILIKE $4)
   AND ($5='all' OR o.referral_type=$5) ORDER BY o.company_name,p.full_name LIMIT 150`,[allowed,cid,q,'%'+q+'%',kind]),
   db.query(`SELECT r.*,o.company_name,o.role_title,o.referral_type,o.fee_amount,o.currency,p.full_name AS requester_name FROM referral_requests r JOIN referral_offers o ON o.id=r.offer_id LEFT JOIN profiles p ON p.user_id=r.requester_id WHERE r.referrer_id=$1 ORDER BY r.created_at DESC LIMIT 100`,[uid]),
   db.query(`SELECT r.*,o.company_name,o.role_title,o.referral_type,o.fee_amount,o.currency,p.full_name AS referrer_name FROM referral_requests r JOIN referral_offers o ON o.id=r.offer_id LEFT JOIN profiles p ON p.user_id=r.referrer_id WHERE r.requester_id=$1 ORDER BY r.created_at DESC LIMIT 100`,[uid])
  ]);
  const own=await db.query(`SELECT o.*,c.name AS community_name FROM referral_offers o JOIN communities c ON c.id=o.community_id WHERE o.user_id=$1 ORDER BY o.company_name`,[uid]);
  return res.json({offers:offers.rows,incoming:incoming.rows,outgoing:outgoing.rows,my_offers:own.rows,communities:mine.rows});
 }
 const b=req.body||{},action=String(b.action||'');
 if(action==='save_offer'){
  const cid=Number(b.community_id),company=String(b.company_name||'').trim(),role=String(b.role_title||'').trim(),type=String(b.referral_type||'free'),fee=b.fee_amount===null||b.fee_amount===''?null:Number(b.fee_amount);
  if(!company)return res.status(400).json({error:'Company name is required.'});
  if(!['free','paid'].includes(type))return res.status(400).json({error:'Choose free or paid referral.'});
  if(type==='paid'&&(!Number.isFinite(fee)||fee<=0))return res.status(400).json({error:'Enter a valid fee for paid referral assistance.'});
  if(type==='free'&&fee!==null)return res.status(400).json({error:'Free referrals cannot have a fee.'});
  const member=await db.query('SELECT id FROM community_memberships WHERE community_id=$1 AND user_id=$2 AND member_status=$3',[cid,uid,'active']);
  if(!member.rowCount)return res.status(403).json({error:'You must be an active member of this community to offer referrals.'});
  const r=await db.query(`INSERT INTO referral_offers(community_id,user_id,company_name,role_title,work_location,referral_type,fee_amount,currency,notes,is_available)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,true)
   ON CONFLICT(community_id,user_id,company_name,role_title) DO UPDATE SET work_location=EXCLUDED.work_location,referral_type=EXCLUDED.referral_type,fee_amount=EXCLUDED.fee_amount,currency=EXCLUDED.currency,notes=EXCLUDED.notes,is_available=true,updated_at=now() RETURNING *`,
   [cid,uid,company.slice(0,160),role.slice(0,160),String(b.work_location||'').slice(0,120),type,fee,String(b.currency||'INR').slice(0,5),String(b.notes||'').slice(0,2000)]);
  return res.status(201).json({offer:r.rows[0]});
 }
 if(action==='toggle_offer'){
  const id=Number(b.offer_id);const r=await db.query('UPDATE referral_offers SET is_available=$1,updated_at=now() WHERE id=$2 AND user_id=$3 RETURNING id,is_available',[!!b.is_available,id,uid]);
  if(!r.rowCount)return res.status(404).json({error:'Referral offer not found.'});return res.json({offer:r.rows[0]});
 }
 if(action==='request_referral'){
  const oid=Number(b.offer_id),message=String(b.message||'').trim(),resume=b.resume_upload_id?Number(b.resume_upload_id):null;
  const o=await db.query('SELECT * FROM referral_offers WHERE id=$1 AND is_available=true',[oid]);if(!o.rowCount)return res.status(404).json({error:'This referral offer is no longer available.'});
  const offer=o.rows[0];if(offer.user_id===uid)return res.status(400).json({error:'You cannot request a referral from yourself.'});
  const members=await db.query('SELECT user_id FROM community_memberships WHERE community_id=$1 AND user_id=ANY($2::text[]) AND member_status=$3',[offer.community_id,[uid,offer.user_id],'active']);
  if(members.rowCount!==2)return res.status(403).json({error:'Referral requests are restricted to members of the same active community.'});
  if(resume){const u=await db.query('SELECT id FROM uploads WHERE id=$1 AND user_id=$2',[resume,uid]);if(!u.rowCount)return res.status(400).json({error:'Resume upload not found.'});}
  const duplicate=await db.query("SELECT id FROM referral_requests WHERE offer_id=$1 AND requester_id=$2 AND status IN ('pending','accepted')",[oid,uid]);if(duplicate.rowCount)return res.status(409).json({error:'You already have an active request for this offer.'});
  const r=await db.query("INSERT INTO referral_requests(offer_id,community_id,requester_id,referrer_id,message,resume_upload_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING *",[oid,offer.community_id,uid,offer.user_id,message.slice(0,3000),resume]);
  await db.query("INSERT INTO notifications(user_id,notification_type,title,body,link) VALUES($1,'referral_request','New referral request',$2,'/?view=referrals')",[offer.user_id,'A community member requested a referral at '+offer.company_name+'.']);
  return res.status(201).json({request:r.rows[0]});
 }
 if(action==='respond'){
  const id=Number(b.request_id),status=String(b.status||'');if(!['accepted','declined','completed'].includes(status))return res.status(400).json({error:'Invalid response status.'});
  const r=await db.query("UPDATE referral_requests SET status=$1,referrer_note=$2,updated_at=now() WHERE id=$3 AND referrer_id=$4 AND status='pending' RETURNING *",[status,String(b.note||'').slice(0,2000),id,uid]);
  if(!r.rowCount)return res.status(404).json({error:'Pending referral request not found.'});
  await db.query("INSERT INTO notifications(user_id,notification_type,title,body,link) VALUES($1,'referral_update',$2,$3,'/?view=referrals')",[r.rows[0].requester_id,'Referral request '+status,'Your referral request has been '+status+'.']);
  return res.json({request:r.rows[0]});
 }
 return res.status(400).json({error:'Unsupported referral action.'});
}