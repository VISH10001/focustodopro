import { supabase } from './supabase';
export async function readCloudSnapshot(userId,client=supabase){
 if(!client)throw Error('Cloud not configured');
 const {data,error}=await client.from('user_data').select('data, updated_at').eq('user_id',userId).maybeSingle();
 if(error)throw error;
 if(data&&typeof data.updated_at!=='string')throw Error('Cloud revision token unavailable');
 return data?{snapshot:data.data,token:data.updated_at}:null;
}
// No blind upsert. Compare the exact observed server token in the update.
export async function writeCloudSnapshot(userId,snapshot,expected,client=supabase){
 if(!client)throw Error('Cloud not configured');
 const oldTime=expected===null?0:Date.parse(expected);
 if(!Number.isFinite(oldTime))throw Error('Invalid cloud revision token');
 const token=new Date(Math.max(Date.now(),oldTime+1)).toISOString();
 const payload={data:snapshot,updated_at:token};
 const table=client.from('user_data');
 const query=expected===null
 ?table.insert({user_id:userId,...payload})
 :table.update(payload).eq('user_id',userId).eq('updated_at',expected);
 const {data,error}=await query.select('updated_at').maybeSingle();
 if(error){if(error.code==='23505')return false;throw error}
 return Boolean(data);
}
