'use strict';

async function editSavedJeopardy(link, pictures, getCredentials, applyChanges) {
  const dialog=document.createElement('dialog');
  dialog.className='tv-share board-editor';
  dialog.innerHTML=`
    <form>
      <h2>Edit saved board</h2>
      <p>These edits apply to this saved game. Your private and TV links stay the same.</p>
      <label for="savedBoardTheme">Theme</label>
      <select id="savedBoardTheme" disabled><option value="year-round">Year-round</option><option value="christmas">Christmas</option></select>
      <label for="boardEditTarget">What to edit</label>
      <select id="boardEditTarget"></select>
      <label class="board-editor-title">Column title <input type="text" maxlength="60"></label>
      <label class="board-editor-question">Question <textarea rows="3"></textarea></label>
      <label class="board-editor-answer">Correct answer <input type="text"></label>
      <label class="board-editor-note">Reveal note <textarea rows="2"></textarea></label>
      <p role="status"></p>
      <button type="submit" disabled>Save board changes</button>
      <button type="button">Close</button>
    </form>`;
  document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  const form=dialog.querySelector('form');
  const target=dialog.querySelector('#boardEditTarget');
  const theme=dialog.querySelector('#savedBoardTheme');
  const status=dialog.querySelector('[role="status"]');
  const save=dialog.querySelector('[type="submit"]');
  const close=dialog.querySelector('[type="button"]');
  const title=dialog.querySelector('.board-editor-title input');
  const question=dialog.querySelector('.board-editor-question textarea');
  const answer=dialog.querySelector('.board-editor-answer input');
  const note=dialog.querySelector('.board-editor-note textarea');
  const fields={title,question,answer,note};
  const original=[];
  const draft=[];
  const changes=new Map();
  let revision, savedTheme;
  close.onclick=()=>dialog.close();

  function option(group,label,entry){
    group.append(new Option(label,String(draft.length)));
    original.push(entry);
    draft.push({...entry});
  }
  function showTarget(){
    const current=draft[Number(target.value)];
    const columnTitle=Object.hasOwn(current,'title');
    for(const [field,input] of Object.entries(fields)){
      input.closest('label').hidden=columnTitle?field!=='title':!Object.hasOwn(current,field);
      input.value=current[field]??'';
    }
  }
  function addClue(group,label,tile,location){
    const q=tile.q;
    const picture=pictures.get(q.id);
    option(group,picture?label+' (picture)':label,{
      ...location,
      ...(picture?{}:{question:q.question}),
      answer:q.pictureAnswer??picture?.title??q.answers[q.correct],
      note:q.pictureNote??picture?.explanation??q.explanation,
    });
  }
  function track(event){
    const field=Object.keys(fields).find(name=>fields[name]===event.target);
    if(!field)return;
    const index=Number(target.value);
    const entry=draft[index];
    entry[field]=event.target.value;
    if(Object.keys(entry).every(key=>entry[key]===original[index][key]))changes.delete(index);
    else changes.set(index,entry);
    save.disabled=!changes.size;
    status.textContent='';
  }

  target.disabled=true;
  Object.values(fields).forEach(input=>input.closest('label').hidden=true);
  status.textContent='Loading board…';
  dialog.showModal();
  try{
    getCredentials();
    const saved=await postTVRoom({mode:'jeopardy',action:'inspect-setup',...link});
    if(!dialog.open)return;
    revision=saved.revision;
    savedTheme=theme.value=quizTheme(saved.setup.theme);
    theme.disabled=false;
    theme.onchange=()=>{
      if(theme.value===savedTheme)changes.delete('theme');
      else changes.set('theme',{theme:theme.value});
      save.disabled=!changes.size;
      status.textContent='';
    };
    saved.setup.board.columns.forEach((column,c)=>{
      const group=document.createElement('optgroup');
      group.label=column.title;
      option(group,'Column title',{column:c,title:column.title});
      column.tiles.forEach((tile,row)=>addClue(group,String(tile.points)+' points',tile,{column:c,row}));
      target.append(group);
    });
    if(saved.setup.board.finalTile)addClue(target,'Final Jeopardy',saved.setup.board.finalTile,{final:true});
    target.disabled=false;
    target.onchange=showTarget;
    form.addEventListener('input',track);
    showTarget();
    status.textContent='';
  }catch(error){
    status.textContent=error.message;
  }

  form.onsubmit=async event=>{
    event.preventDefault();
    if(!changes.size||save.disabled)return;
    save.disabled=close.disabled=target.disabled=theme.disabled=true;
    Object.values(fields).forEach(input=>input.disabled=true);
    status.textContent='Saving changes…';
    try{
      const saved=await postTVRoom({
        mode:'jeopardy',action:'edit-setup',...link,...getCredentials(),
        revision,edits:[...changes.values()]
      });
      revision=saved.revision;
      savedTheme=theme.value;
      changes.forEach((entry,index)=>{if(index!=='theme')original[index]={...entry}});
      changes.clear();
      applyChanges(saved);
      status.textContent='Board changes saved.';
    }catch(error){
      status.textContent=error.message;
    }finally{
      save.disabled=!changes.size;
      close.disabled=target.disabled=theme.disabled=false;
      Object.values(fields).forEach(input=>input.disabled=false);
    }
  };
  dialog.addEventListener('cancel',event=>{if(close.disabled)event.preventDefault()});
}
