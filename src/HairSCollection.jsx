import { deleteAccountRecord, watchAccountTransaction } from './accountSync.js';
import React,{useEffect,useRef,useState} from 'react';
import {Plus,Trash2,ExternalLink,ImagePlus,Check,Pencil,Search,X,LayoutGrid,List} from 'lucide-react';
import './HairSCollection.css';


const DB='beauty-hairs-v1',STORE='records';
const open=()=>new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE,{keyPath:'id'})};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
async function operate(mode,method,value){const db=await open();try{return await new Promise((resolve,reject)=>{const tx=watchAccountTransaction(db.transaction(STORE,mode)),store=tx.objectStore(STORE),req=method==='delete'?deleteAccountRecord(store,value):store[method](...(value===undefined?[]:[value]));req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.onerror=()=>reject(tx.error)})}finally{db.close()}}
const canonicalize=raw=>{try{
 const u=new URL(raw.trim());if(u.protocol!=='https:')return null;
 const h=u.hostname.toLowerCase().replace(/^(www\.|m\.)/,'');
 if(h==='youtube.com'||h==='youtu.be'){
  const id=h==='youtu.be'?u.pathname.split('/')[1]:u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/)?.[1];
  if(!/^[\w-]{11}$/.test(id||''))return null;
  return {platform:'youtube',url:'https://www.youtube.com/watch?v='+id,id};
 }
 if(h==='instagram.com'){
  const m=u.pathname.match(/^\/(p|reel|tv)\/([a-zA-Z0-9_-]+)\/?/);
  if(!m)return null;
  return {platform:'instagram',url:'https://www.instagram.com/'+m[1]+'/'+m[2]+'/'};
 }
 return null;
}catch{return null}};
const thumbFor=(row)=>{if(row.manualThumbnail||row.thumbnail)return row.manualThumbnail||row.thumbnail;try{const u=new URL(row.url);const id=u.hostname.includes('youtu.be')?u.pathname.split('/')[1]:u.searchParams.get('v')||u.pathname.match(/\/(?:shorts|live)\/([\w-]{11})/)?.[1];return /^[\w-]{11}$/.test(id||'')?'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg':''}catch{return ''}};
const parseTags=text=>[...new Set(String(text||'').split(/[,\n#]+/).map(t=>t.trim().replace(/^#+/,'').slice(0,40)).filter(Boolean))].slice(0,20);
async function resize(file){
 if(!file.type.startsWith('image/'))throw Error('사진 파일만 올릴 수 있어.');
 if(file.size>15*1024*1024)throw Error('15MB 이하 사진을 선택해줘.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('사진을 읽지 못했어.'));img.src=url});
  const max=750,scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.73));
  if(!blob)throw Error('사진 압축에 실패했어.');
  return blob;
 }finally{URL.revokeObjectURL(url)}
}
function CollectionCard({item,onUpdate,onDelete}){
 const [edit,setEdit]=useState(false),[title,setTitle]=useState(item.title||''),[editingTags,setEditingTags]=useState(false),[tagDraft,setTagDraft]=useState('');
 const [thumbFailed,setThumbFailed]=useState(false),fileRef=useRef(null);
 const [localUrl,setLocalUrl]=useState('');
 useEffect(()=>{if(!item.manualThumbnail){setLocalUrl('');return}const u=URL.createObjectURL(item.manualThumbnail);setLocalUrl(u);return()=>URL.revokeObjectURL(u)},[item.manualThumbnail]);
 useEffect(()=>{setTitle(item.title||'')},[item.title]);
 useEffect(()=>setThumbFailed(false),[item.thumbnail,item.manualThumbnail]);
 const thumbnail=item.manualThumbnail?localUrl:thumbFor(item);
 async function upload(e){const file=e.target.files?.[0];e.target.value='';if(!file)return;try{await onUpdate(item,{manualThumbnail:await resize(file)})}catch(ex){alert(ex.message)}}
 async function changeTitle(){if((item.platform==='youtube'||item.url?.includes('youtu'))&&!title.trim())return;await onUpdate(item,{title:title.trim().slice(0,250)});setEdit(false)}
 async function addTags(){
  const next=parseTags(tagDraft);
  if(!next.length){setEditingTags(false);return}
  const existing=Array.isArray(item.tags)?item.tags:[];
  const merged=[...new Set([...existing,...next])].slice(0,20);
  await onUpdate(item,{tags:merged});
  setTagDraft('');setEditingTags(false);
 }
 async function deleteTag(tag){
  await onUpdate(item,{tags:(item.tags||[]).filter(x=>x!==tag)});
 }
 return <article className="collect-card">
  <div className="collect-item-main">
   <div className="collect-photo-wrap">
    {(item.platform==='instagram'||item.url?.includes('instagram'))?<button className="collect-photo-trigger" type="button" aria-label="인스타그램 썸네일 사진 선택" onClick={()=>fileRef.current?.click()}>
      {thumbnail&&!thumbFailed?<img src={thumbnail} alt="" loading="lazy" onError={()=>setThumbFailed(true)}/>:<span className="collect-no-photo"><ImagePlus size={19}/> 사진 추가</span>}
      <span className="collect-photo-upload"><ImagePlus size={14}/></span>
    </button>:thumbnail&&!thumbFailed?<img src={thumbnail} alt="" loading="lazy" onError={()=>setThumbFailed(true)}/>:<span className="collect-no-photo"><ImagePlus size={19}/> 사진 없음</span>}
    <input ref={fileRef} type="file" accept="image/*" hidden onChange={upload}/>
   </div>
   <div className="collect-info">
    <small>{item.platform==='youtube'?'YouTube':'Instagram'}</small>
    {edit?<div className="collect-title-edit"><input aria-label="수집 제목 수정" value={title} placeholder={item.platform==='instagram'?'인스타그램 제목 직접 입력':'영상 제목'} onChange={e=>setTitle(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();changeTitle()};if(e.key==='Escape'){setEdit(false);setTitle(item.title||'')}}} autoFocus/><button type="button" aria-label="제목 저장" onClick={changeTitle}><Check size={17}/></button></div>:<a href={item.url} target="_blank" rel="noopener noreferrer" className="collect-title">{item.title||(item.platform==='instagram'?'인스타그램 게시물 보기':'제목 입력 필요')} <ExternalLink size={13}/></a>}
    <span className="collect-url">{item.url}</span>
    <div className="collect-tags">
      {(item.tags||[]).map(tag=><span className="collect-tag-chip" key={tag}>#{tag}<button type="button" aria-label={tag+' 태그 삭제'} onClick={()=>deleteTag(tag)}>×</button></span>)}
      {!editingTags&&<button type="button" onClick={()=>{setTagDraft('');setEditingTags(true)}}><Plus size={14}/> 태그 추가</button>}
    </div>
    {editingTags&&<div className="collect-tags-edit">
      <input aria-label="태그 입력" value={tagDraft} placeholder="태그 입력 · 쉼표로 여러 개 가능" onChange={e=>setTagDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addTags()};if(e.key==='Escape'){setEditingTags(false);setTagDraft('')}}} autoFocus/>
      <button type="button" onClick={addTags} aria-label="태그 추가 저장"><Check size={16}/> 추가</button>
      <button type="button" onClick={()=>{setEditingTags(false);setTagDraft('')}} aria-label="태그 추가 취소">취소</button>
    </div>}
    <div className="collect-actions">
     <button type="button" onClick={()=>{setEdit(!edit);setTitle(item.title||'')}}><Pencil size={14}/> 제목</button>
     <button type="button" onClick={()=>onDelete(item)}><Trash2 size={14}/> 삭제</button>
    </div>
   </div>
  </div>
 </article>
}
export default function HairSCollection({userId}){
 const read=()=>operate('readonly','getAll');const save=row=>operate('readwrite','put',row);const remove=id=>operate('readwrite','delete',id);
 const [folders,setFolders]=useState([]),[activeFolder,setActiveFolder]=useState('folder-1'),[activeBoard,setActiveBoard]=useState('board-1'),[menu,setMenu]=useState(null);const [searchOpen,setSearchOpen]=useState(false),[addOpen,setAddOpen]=useState(false),[view,setView]=useState('gallery');const [url,setUrl]=useState(''),[search,setSearch]=useState(''),[items,setItems]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function reload(){setItems((await read()||[]).filter(x=>x.userId===userId&&x.type==='link').sort((a,b)=>(b.createdAt||b.created||0)-(a.createdAt||a.created||0)))}
 useEffect(()=>{const refresh=async()=>{await reload();const config=await operate('readonly','get','collection-layout-'+userId);setFolders(config?.folders?.length?config.folders:Array.from({length:4},(_,i)=>({id:'folder-'+(i+1),name:'함'+(i+1),boards:[{id:'board-1',name:'함1'},{id:'board-2',name:'함2'}]})))};refresh().catch(e=>setError('저장 기록을 읽지 못했어: '+e.message))},[userId]);
 async function persistFolders(next){setFolders(next);try{await save({id:'collection-layout-'+userId,userId,type:'collection-layout',folders:next})}catch(e){setError('함 저장 실패: '+e.message)}}
 function editName(kind,id){const folder=folders.find(x=>x.id===activeFolder);const target=kind==='folder'?folders.find(x=>x.id===id):folder?.boards.find(x=>x.id===id);if(!target)return;const name=prompt('이름 수정',target.name);if(!name?.trim())return;persistFolders(folders.map(f=>kind==='folder'&&f.id===id?{...f,name:name.trim()}:kind==='board'&&f.id===activeFolder?{...f,boards:f.boards.map(b=>b.id===id?{...b,name:name.trim()}:b)}:f));setMenu(null)}
 function addFolder(){const name=prompt('새 상위함 이름','새 함');if(!name?.trim())return;const id=crypto.randomUUID();persistFolders([...folders,{id,name:name.trim(),boards:[{id:'board-1',name:'함1'},{id:'board-2',name:'함2'}]}]);setActiveFolder(id);setActiveBoard('board-1')}
 function addBoard(){const name=prompt('새 보드 이름','함'+((folders.find(f=>f.id===activeFolder)?.boards.length||0)+1));if(!name?.trim())return;const id=crypto.randomUUID();persistFolders(folders.map(f=>f.id===activeFolder?{...f,boards:[...f.boards,{id,name:name.trim()}]}:f));setActiveBoard(id)}
 const activeFolderData=folders.find(f=>f.id===activeFolder)||folders[0];
 async function add(e){
  e.preventDefault();setError('');setNotice('');
  const parsed=canonicalize(url);
  if(!parsed){setError('유튜브 영상 또는 인스타그램 게시물 링크를 입력해줘.');return}
  if(items.some(x=>x.url===parsed.url)){setError('이미 수집한 링크야.');return}
  setBusy(true);
  try{
   let info={};
   try{const res=await fetch('/api/collect-metadata?url='+encodeURIComponent(parsed.url));if(res.ok)info=await res.json()}catch{}
   const title=parsed.platform==='youtube'?String(info.title||'').trim().slice(0,250):'';
   const thumb=parsed.platform==='youtube'?'https://i.ytimg.com/vi/'+parsed.id+'/hqdefault.jpg':(String(info.thumbnail||'').startsWith('https://')?info.thumbnail:'');
   await save({id:crypto.randomUUID(),platform:parsed.platform,url:parsed.url,title,tags:[],thumbnail:thumb,userId,type:'link',folderId:activeFolder,boardId:activeBoard,created:Date.now(),createdAt:Date.now()});
   await reload();setUrl('');setAddOpen(false);
   setNotice(parsed.platform==='instagram'?'인스타그램 링크 수집 완료! 카드에서 제목과 태그를 추가할 수 있어.':title?'유튜브 수집 완료!':'유튜브 링크 수집 완료! 제목은 수정할 수 있어.');
  }catch(err){setError('수집 실패: '+err.message)}
  finally{setBusy(false)}
 }
 async function update(item,patch){try{await save({...item,...patch,updatedAt:Date.now()});await reload()}catch(err){setError('저장 실패: '+err.message)}}
 async function del(item){if(!confirm('이 수집 링크를 삭제할까?'))return;try{await remove(item.id);await reload()}catch(err){setError('삭제 실패: '+err.message)}}
 const keyword=search.trim().replace(/^#/,'').toLocaleLowerCase();
 const scoped=items.filter(item=>(item.folderId||'folder-1')===activeFolder&&(item.boardId||'board-1')===activeBoard);const filtered=keyword?scoped.filter(item=>[item.title,item.url,item.platform,...(Array.isArray(item.tags)?item.tags:[])].some(value=>String(value||'').toLocaleLowerCase().includes(keyword))):scoped;
 return <section className="collect collect-fashion">
<div className="collect-fashion-head"><h2>영상</h2><button aria-label="검색" onClick={()=>setSearchOpen(true)}><Search/></button><span>({scoped.length})</span></div>
<div className="collect-folder-tabs">{folders.map(folder=><button key={folder.id} className={activeFolder===folder.id?'selected':''} onClick={()=>{setActiveFolder(folder.id);setActiveBoard(folder.boards[0]?.id||'board-1')}} onContextMenu={e=>{e.preventDefault();setMenu({kind:'folder',id:folder.id})}} onTouchStart={e=>{const id=setTimeout(()=>setMenu({kind:'folder',id:folder.id}),550);e.currentTarget.dataset.timer=id}} onTouchEnd={e=>clearTimeout(Number(e.currentTarget.dataset.timer))} onTouchMove={e=>clearTimeout(Number(e.currentTarget.dataset.timer))}>{folder.name}</button>)}<button aria-label="상위함 추가" onClick={addFolder}><Plus size={20}/></button></div>
<div className="collect-board-tabs">{activeFolderData?.boards.map(board=><button key={board.id} className={activeBoard===board.id?'selected':''} onClick={()=>setActiveBoard(board.id)} onContextMenu={e=>{e.preventDefault();setMenu({kind:'board',id:board.id})}} onTouchStart={e=>{const id=setTimeout(()=>setMenu({kind:'board',id:board.id}),550);e.currentTarget.dataset.timer=id}} onTouchEnd={e=>clearTimeout(Number(e.currentTarget.dataset.timer))} onTouchMove={e=>clearTimeout(Number(e.currentTarget.dataset.timer))}>{board.name}</button>)}<button aria-label="보드 추가" onClick={addBoard}><Plus size={20}/></button></div>
{menu&&<div className="collect-fashion-shade" onClick={()=>setMenu(null)}><div className="collect-fashion-dialog" onClick={e=>e.stopPropagation()}><header><strong>{menu.kind==='folder'?'상위함':'보드'} 편집</strong><button onClick={()=>setMenu(null)}><X/></button></header><button className="collect-fashion-submit" onClick={()=>editName(menu.kind,menu.id)}><Pencil size={16}/> 이름 편집</button></div></div>}
<div className="collect-fashion-tools"><span>{filtered.length}개</span><div><button aria-label="갤러리" className={view==='gallery'?'active':''} onClick={()=>setView('gallery')}><LayoutGrid/></button><button aria-label="목록" className={view==='list'?'active':''} onClick={()=>setView('list')}><List/></button><button className="collect-fashion-add" aria-label="추가" onClick={()=>setAddOpen(true)}><Plus/></button></div></div>
{searchOpen&&<div className="collect-fashion-shade" onClick={()=>setSearchOpen(false)}><div className="collect-fashion-dialog" onClick={e=>e.stopPropagation()}><header><strong>검색</strong><button onClick={()=>setSearchOpen(false)}><X/></button></header><div className="collect-search"><Search size={18}/><input autoFocus placeholder="제목 · 태그 · 링크 검색" value={search} onChange={e=>setSearch(e.target.value)}/></div><button className="collect-fashion-submit" onClick={()=>setSearchOpen(false)}>결과 보기 ({filtered.length}개)</button></div></div>}
{addOpen&&<div className="collect-fashion-shade" onClick={()=>setAddOpen(false)}><div className="collect-fashion-dialog" onClick={e=>e.stopPropagation()}><header><strong>영상 수집</strong><button onClick={()=>setAddOpen(false)}><X/></button></header><form className="collect-entry" onSubmit={add}><div><input autoFocus type="url" required placeholder="유튜브 또는 인스타그램 링크" value={url} onChange={e=>setUrl(e.target.value)}/><button type="submit" disabled={busy}><Plus size={17}/> 수집</button></div></form></div></div>}
  {error&&<p className="collect-error" role="alert">{error}</p>}
  {notice&&<p className="collect-notice" role="status">{notice}</p>}
  
  <div className={view==='gallery'?'collect-list collect-gallery':'collect-list'}>{filtered.map(item=><CollectionCard key={item.id} item={item} onUpdate={update} onDelete={del}/>)}</div>
  {!items.length&&<p className="collect-empty">링크를 하나 붙여넣으면 여기에 쌓여 💜</p>}
  {items.length>0&&filtered.length===0&&<p className="collect-empty">검색 결과가 없어.</p>}
  <p className="collect-foot" hidden>YouTube 제목은 공개 정보를 사용하고, YouTube와 Instagram 모두 태그를 직접 붙일 수 있어. Instagram도 제목을 직접 입력할 수 있고 썸네일을 수동 등록할 수 있어. 수집 링크와 수동 사진은 현재 이 기기의 IndexedDB에 저장돼. 다른 기기와 자동 동기화되지는 않아.</p>
 </section>
}
