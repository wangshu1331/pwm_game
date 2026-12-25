(() => {
  'use strict';
  const $=id=>document.getElementById(id), board=$('board'), pathCanvas=$('path'), pathCtx=pathCanvas.getContext('2d');
  let COLS=10, ROWS=8;
  const CATS=[
    {name:'中华田园猫',face:'🐈',tone:'orange',file:'chinese_rural.svg',card:'linen'}, {name:'橘猫',face:'🐱',tone:'ginger',file:'ginger.svg',card:'peach'},
    {name:'狸花猫',face:'🐈',tone:'tabby',file:'tabby.svg',card:'sage'}, {name:'三花猫',face:'🐱',tone:'calico',file:'calico.svg',card:'rose'},
    {name:'奶牛猫',face:'🐈',tone:'cow',file:'cow.svg',card:'sky'}, {name:'山东狮子猫',face:'😺',tone:'white',file:'lion.svg',card:'lavender'},
    {name:'四川简州猫',face:'🐱',tone:'brown',file:'jianzhou.svg',card:'sand'}, {name:'云南短尾猫',face:'🐈',tone:'smoke',file:'bobtail.svg',card:'ice'},
    {name:'黑猫',face:'🐈‍⬛',tone:'black',file:'black.svg',card:'night'}, {name:'白猫',face:'🐈',tone:'snow',file:'white.svg',card:'cream'}
  ];
  const TYPES=CATS.map(c=>c.name), catInfo=Object.fromEntries(CATS.map(c=>[c.name,c]));
  const levels=[
    {name:'暖阳客厅',time:120,pairs:20,guide:'先从边缘和同排的猫开始，熟悉两次转弯内的连线。'},
    {name:'窗台花园',time:130,pairs:30,guide:'中间的空位会逐渐变多，优先消除挡路的猫。'},
    {name:'深夜猫咖',time:165,pairs:40,guide:'牌面更密集，记住相同猫的斑纹，连续消除能获得更多分数。'},
    {name:'午后庭院',time:175,pairs:30,guide:'棋盘分成两块，空出的中间通道可以帮助你跨区连线。',layout:(r,c)=>
      ![COLS/2-1,COLS/2].includes(c) &&
      !(COLS===10&&(r===0||r===ROWS-1)&&(c===0||c===COLS-1))},
    {name:'雨天猫咖',time:190,pairs:32,guide:'中间留有空白，先处理内侧的猫，外圈路线会越来越宽。',layout:(r,c)=>
      Math.abs(r-(ROWS-1)/2)>=2 || Math.abs(c-(COLS-1)/2)>=2},
    {name:'屋顶花园',time:205,pairs:36,guide:'错开的窄带需要多利用棋盘外围绕线，别只看直线。',layout:(r,c)=>
      !(r===2&&c<4) && !(r===ROWS-3&&c>=COLS-4)},
    {name:'深夜巡游',time:220,pairs:36,guide:'花色更容易混淆，注意耳朵、脸部斑纹和毛色细节。',layout:(r,c)=>
      !((r<2&&c<2)||(r>=ROWS-2&&c>=COLS-2)),
      palette:[0,2,6,5,9,7,0,2,6,5,9,7,1,3,4,8]},
    {name:'猫咖闭店',time:240,pairs:38,guide:'最后一关牌面最密集，先拆出通道，再保持连击。',layout:(r,c)=>
      !((r===2||r===ROWS-3)&&(c===r-1||c===r))}
  ];
  let level=0,time=0,score=0,combo=0,hints=3,tiles=[],selected=null,paused=true,started=false,gameOver=false,timer=null,muted=false;
  const rankKey='meowlink.scores.v1';
  const nameKey='meowlink.player.v1',playerName=$('player-name');
  const cleanName=value=>typeof value==='string'?value.trim().slice(0,playerName.maxLength).trim():'';
  let scores=[],roundName='';
  try{playerName.value=cleanName(window.localStorage.getItem(nameKey));}catch{}
  function savePlayerName(){
    const name=cleanName(playerName.value);
    try{window.localStorage.setItem(nameKey,name);}catch{}
    updateStartState();
    return name;
  }
  function updateStartState(){
    const hasName=started||!!cleanName(playerName.value);
    $('start').disabled=!hasName;
    $('start').title=hasName?'':'请先输入昵称';
  }
  playerName.addEventListener('input',updateStartState);
  playerName.addEventListener('change',savePlayerName);
  try{
    const saved=JSON.parse(window.localStorage.getItem(rankKey)||'[]');
    if(Array.isArray(saved))scores=saved.filter(entry=>entry&&
      Number.isSafeInteger(entry.score)&&entry.score>=0&&Number.isInteger(entry.stage)&&
      entry.stage>=1&&entry.stage<=levels.length&&typeof entry.won==='boolean');
  }catch{}
  function sortScores(){
    scores.sort((a,b)=>b.score-a.score||Number(b.won)-Number(a.won)||b.stage-a.stage);
    scores=scores.slice(0,10);
  }
  function showScores(){
    $('rank-empty').hidden=scores.length>0;
    $('rank').replaceChildren();
    for(const entry of scores){
      const row=document.createElement('li'),summary=document.createElement('div');
      const name=document.createElement('span'),value=document.createElement('strong');
      name.className='rank-name';
      name.textContent=cleanName(entry.name)||'匿名';
      value.textContent=entry.score.toLocaleString('zh-CN');
      summary.append(value,entry.won?'通关':`第 ${entry.stage} 关`);
      row.append(name,summary);
      $('rank').appendChild(row);
    }
  }
  function recordScore(won){
    scores.push({score,stage:level+1,won,name:roundName});
    sortScores();
    try{window.localStorage.setItem(rankKey,JSON.stringify(scores));}
    catch{$('rank-note').textContent='浏览器无法保存成绩，关闭页面后将清空。';}
    showScores();
  }
  function configureBoard(){
    COLS=window.innerWidth<=700?8:10;
    ROWS=80/COLS;
    board.style.gridTemplateColumns=`repeat(${COLS},minmax(0,1fr))`;
    board.style.gridTemplateRows=`repeat(${ROWS},minmax(0,1fr))`;
    board.style.aspectRatio=`${COLS}/${ROWS}`;
  }
  function freshBoard(){
    configureBoard();
    const {pairs,layout,palette}=levels[level],cells=[],solution=[];
    const offset=(ROWS*COLS-pairs*2)/2;
    tiles=Array.from({length:ROWS},(_,r)=>Array.from({length:COLS},(_,c)=>{
      const i=r*COLS+c;
      if(layout?!layout(r,c):i<offset||i>=offset+pairs*2)return null;
      cells.push({r,c});
      return TYPES[0];
    }));
    // Remove pairs from an occupied board first, then assign the cat pictures
    // to those pairs. The same removal order will solve the starting board.
    const kinds=palette||TYPES.map((_,i)=>i);
    const pool=Array.from({length:pairs},(_,i)=>TYPES[kinds[i%kinds.length]]);
    permute(pool);
    while(cells.length){
      const a=cells[0],b=cells.find(p=>p.c!==a.c)||cells[1];
      let pair=[a,b];
      for(let tries=0;tries<10;tries++){
        const first=cells[Math.floor(Math.random()*cells.length)];
        const second=cells[Math.floor(Math.random()*cells.length)];
        if(canLink(first,second)){pair=[first,second];break;}
      }
      for(const pos of pair){
        tiles[pos.r][pos.c]=null;
        cells.splice(cells.indexOf(pos),1);
      }
      solution.push(pair);
    }
    solution.forEach((pair,i)=>pair.forEach(({r,c})=>tiles[r][c]=pool[i]));
    return solution;
  }
  function permute(values){
    for(let i=values.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [values[i],values[j]]=[values[j],values[i]];
    }
  }
  function occupied(r,c){
    return r>=0 && r<ROWS && c>=0 && c<COLS && tiles[r][c]!=null;
  }
  function canLink(a,b){
    if(!a||!b||!occupied(a.r,a.c)||!occupied(b.r,b.c)||(a.r===b.r&&a.c===b.c)||tiles[a.r][a.c]!==tiles[b.r][b.c])return null;
    const dirs=[[1,0],[-1,0],[0,1],[0,-1]],queue=[];
    for(let d=0;d<dirs.length;d++)queue.push({r:a.r,c:a.c,d,turns:0,path:[a]});
    const visited=new Set();
    for(let i=0;i<queue.length;i++){
      const cur=queue[i],[dr,dc]=dirs[cur.d],r=cur.r+dr,c=cur.c+dc,turns=cur.turns;
      if(r < -1||r > ROWS||c < -1||c > COLS)continue;
      const atEnd=r===b.r&&c===b.c;
      if(!atEnd&&occupied(r,c))continue;
      const path=cur.path.concat([{r,c}]);
      if(atEnd)return path;
      const key=`${r},${c},${cur.d},${turns}`;if(visited.has(key))continue;visited.add(key);
      for(let d=0;d<dirs.length;d++){
        const nextTurns=turns+(d===cur.d?0:1);if(nextTurns<=2)queue.push({r,c,d,turns:nextTurns,path});
      }
    }
    return null;
  }
  function firstPair(){
    const seen=new Map();
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
      const name=tiles[r][c];
      if(!name)continue;
      const pos={r,c}, others=seen.get(name)||[];
      for(const other of others)if(canLink(other,pos))return [other,pos];
      others.push(pos);
      seen.set(name,others);
    }
    return null;
  }

  // The topmost two tiles have an empty lane above them. In separate
  // columns, use the top tile of each column instead.
  function rearrange(){
    const cells=[],values=[];
    tiles.forEach((row,r)=>row.forEach((v,c)=>{
      if(v){cells.push({r,c});values.push(v)}
    }));
    if(!cells.length)return;
    permute(values);
    cells.forEach(({r,c},i)=>tiles[r][c]=values[i]);
    if(firstPair())return;
    const a=cells[0], b=cells.find(p=>p.c!==a.c)||cells[1];
    const other=cells.find(p=>p!==a && tiles[p.r][p.c]===tiles[a.r][a.c]);
    [tiles[b.r][b.c],tiles[other.r][other.c]]=[tiles[other.r][other.c],tiles[b.r][b.c]];
  }

  let hintTimer,noticeTimer,linkFrame=0,advanceTimer=0,stuck=false;
  const linkEffects=[];
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  function resetChoice(){
    clearTimeout(hintTimer);
    selected=null;
  }
  function render(){
    stuck=!paused && !advanceTimer && !firstPair();
    if(stuck){
      clearTimeout(noticeTimer);
      $('notice').textContent='没有可消除的猫，已停表，请点「免费重排」';
    }
    board.parentElement.classList.toggle('locked',!started || paused);
    board.innerHTML='';
    for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
      const b=document.createElement('button'),cat=catInfo[tiles[r][c]];
      b.className='tile '+(cat?`tone-${cat.tone} card-${cat.card}`:'empty');
      b.dataset.r=r;b.dataset.c=c;
      b.disabled=paused||stuck||gameOver||!cat;
      if(cat)b.innerHTML=`<span class="cat-face"><img src="assets/cats/${cat.file}" alt="${cat.name}"></span>`;
      board.appendChild(b);
    }
    $('level').textContent=`${level+1} / ${levels.length}`;
    $('player-display').textContent=roundName||cleanName(playerName.value)||'匿名';
    $('time').textContent=Math.ceil(time);
    $('score').textContent=score;
    $('combo').textContent=combo;
    $('hints').textContent=hints;
    $('pause').disabled=!!advanceTimer;
    $('pause').hidden=!started||gameOver;
    $('pause').textContent=paused?'继续':'暂停';
    $('overlay').classList.toggle('hidden',!paused);
    $('player-name').hidden=started;
    document.querySelector('.start-name-label').hidden=started;
    $('start').hidden=gameOver;
    $('start').textContent=started?'继续游戏':'开始游戏';
    $('hint').disabled=paused||stuck||!!advanceTimer||!hints;
    $('shuffle').textContent=stuck?'免费重排':'重排';
    $('shuffle').disabled=paused||!!advanceTimer;
  }
  function markChoice(point){
    selected=point;
    for(const tile of board.children){
      const r=Number(tile.dataset.r),c=Number(tile.dataset.c);
      const active=!!point && point.r===r && point.c===c;
      tile.classList.remove('failed','hinted');
      tile.classList.toggle('selected',active);
    }
  }
  function resizeCanvas(){
    const dpr=window.devicePixelRatio||1;
    pathCanvas.width=Math.round(pathCanvas.clientWidth*dpr);
    pathCanvas.height=Math.round(pathCanvas.clientHeight*dpr);
    pathCtx.setTransform(dpr,0,0,dpr,0,0);
  }
  function clearLink(){
    cancelAnimationFrame(linkFrame);
    linkFrame=0;
    linkEffects.length=0;
    pathCtx.clearRect(0,0,pathCanvas.clientWidth,pathCanvas.clientHeight);
  }
  function drawLink(link){
    const rect=pathCanvas.getBoundingClientRect();
    let length=0;
    const points=link.map(({r,c},i)=>{
      const row=Math.min(ROWS-1,Math.max(0,r)),col=Math.min(COLS-1,Math.max(0,c));
      const tile=board.children[row*COLS+col],cell=tile.getBoundingClientRect();
      const x=c<0?4:c>=COLS?rect.width-4:cell.left-rect.left+cell.width/2;
      const y=r<0?4:r>=ROWS?rect.height-4:cell.top-rect.top+cell.height/2;
      return {x,y,tile};
    });
    points.forEach((p,i)=>{
      if(i)length+=Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y);
      p.distance=length;
    });
    const ends=[points[0],points.at(-1)].map(({x,y,tile})=>{
      const img=tile.querySelector('img');
      return {x,y,img,width:img.clientWidth,height:img.clientHeight};
    });
    const reduced=reducedMotion.matches,duration=reduced?140:380;
    linkEffects.push({points,ends,length,reduced,duration,start:performance.now()});
    if(!linkFrame)linkFrame=requestAnimationFrame(paintLinks);
    return duration;
  }
  function paintLinks(now){
    const ctx=pathCtx;
    ctx.clearRect(0,0,pathCanvas.clientWidth,pathCanvas.clientHeight);
    for(const effect of linkEffects){
      const {points,ends,length,reduced,duration,start}=effect;
      const t=Math.max(0,(now-start)/duration);
      if(t>=1)continue;
      const fade=1-Math.max(0,(t-.28)/.72);
      ctx.save();
      ctx.beginPath();
      points.forEach(({x,y},i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.lineCap=ctx.lineJoin='round';
      ctx.globalAlpha=fade*.36;
      ctx.strokeStyle='#ff9e35';
      ctx.lineWidth=12;
      ctx.stroke();
      ctx.globalAlpha=fade;
      ctx.strokeStyle='#e97846';
      ctx.lineWidth=5;
      ctx.stroke();
      ctx.strokeStyle='#fff5c8';
      ctx.lineWidth=2.5;
      ctx.stroke();

      if(!reduced){
        const head=Math.min(1,t/.65)*length;
        for(let i=3;i>=0;i--){
          const d=head-i*9;
          if(d<0)continue;
          const j=points.findIndex((p,index)=>index>0&&p.distance>=d);
          if(j<1)continue;
          const a=points[j-1],b=points[j],u=(d-a.distance)/(b.distance-a.distance || 1);
          ctx.beginPath();
          ctx.arc(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u,5-i,0,Math.PI*2);
          ctx.fillStyle=i?'#ffbc57':'#fffef2';
          ctx.globalAlpha=fade*(1-i*.19);
          ctx.fill();
        }
      }

      ends.forEach(({x,y,img,width,height},i)=>{
        const pop=Math.min(1,t/.4),shrink=Math.max(0,(t-.32)/.68);
        if(img.complete&&img.naturalWidth){
          ctx.save();
          ctx.globalAlpha=reduced?1-t:1-shrink;
          ctx.translate(x,y);
          if(!reduced){
            ctx.rotate((i?-1:1)*Math.sin(pop*Math.PI*3)*.15*(1-pop));
            const scale=1+.12*Math.sin(Math.PI*pop)-.7*shrink;
            ctx.scale(scale,scale);
          }
          const fit=Math.min(width/img.naturalWidth,height/img.naturalHeight);
          const w=img.naturalWidth*fit,h=img.naturalHeight*fit;
          ctx.drawImage(img,-w/2,-h/2,w,h);
          ctx.restore();
        }
        ctx.globalAlpha=fade*.85;
        ctx.beginPath();
        ctx.arc(x,y,Math.min(width,height)*(reduced?.35:.27+t*.4),0,Math.PI*2);
        ctx.strokeStyle='#ffb454';
        ctx.lineWidth=2;
        ctx.stroke();
      });
      ctx.restore();
    }
    while(linkEffects.length&&now-linkEffects[0].start>=linkEffects[0].duration)linkEffects.shift();
    linkFrame=linkEffects.length?requestAnimationFrame(paintLinks):0;
  }
  function failEffect(a,b){
    for(const {r,c} of [a,b]){
      const tile=board.children[r*COLS+c];
      tile.classList.add('failed');
      tile.onanimationend=e=>{if(e.animationName==='failedShake')tile.classList.remove('failed')};
    }
    say(tiles[a.r][a.c]===tiles[b.r][b.c]?'同款，但两次转弯内没有通路':'花色不同，再仔细看看');
  }
  function pick(r,c){
    if(!occupied(r,c)||paused||!started)return;
    clearTimeout(hintTimer);
    $('notice').textContent='';
    const current={r,c},previous=selected;
    if(!previous)return markChoice(current);
    if(previous.r===r&&previous.c===c)return markChoice(null);
    const link=canLink(previous,current);
    if(!link){
      markChoice(current);
      failEffect(previous,current);
      return;
    }
    const duration=drawLink(link);
    tiles[previous.r][previous.c]=tiles[r][c]=null;
    score+=100+(++combo)*20;
    resetChoice();
    if(!tiles.some(row=>row.some(Boolean))){
      $('score').textContent=score;
      $('combo').textContent=combo;
      advanceTimer=setTimeout(()=>{advanceTimer=0;next();},duration);
      $('pause').disabled=$('shuffle').disabled=$('hint').disabled=true;
      for(const tile of board.children){tile.disabled=true;tile.classList.add('empty');}
      return;
    }
    render();
  }
  function shuffle(){
    if(paused||gameOver)return;
    const free=stuck;
    if(!free&&!window.confirm('确定重排剩余的猫猫吗？将扣除 30 分，最低扣到 0 分。'))return;
    clearLink();
    resetChoice();
    rearrange();
    if(!free)score=Math.max(0,score-30);
    render();
    say(free?'已免费重排，继续计时':'棋盘已重排');
  }
  function say(text){
    clearTimeout(noticeTimer);
    $('notice').textContent=text;
    noticeTimer=setTimeout(()=>$('notice').textContent='',1450);
  }
  function hint(){
    if(paused||hints<=0)return;
    const pair=firstPair();
    if(!pair)return render();
    resetChoice();
    hints--;
    render();
    for(const {r,c} of pair)board.children[r*COLS+c].classList.add('hinted');
    hintTimer=setTimeout(()=>markChoice(null),1500);
  }
  function next(){
    if(level>=levels.length-1)return end('🎉 八关全部通关！',true);
    level++;
    time=levels[level].time;
    score+=500;
    combo=0;
    stopRound();
    $('message').innerHTML=`☕ 进入${levels[level].name}<small>${levels[level].guide}</small>`;
    freshBoard();
    render();
    resizeCanvas();
  }
  function stopRound(){
    resetChoice();
    clearLink();
    $('notice').textContent='';
    paused=true;
    clearInterval(timer);
  }
  function end(text,won=false){
    if(gameOver)return;
    stopRound();
    gameOver=true;
    recordScore(won);
    $('message').innerHTML=`${text}<small>本局得分 ${score.toLocaleString('zh-CN')}</small>`;
    render();
  }
  function start(){
    if(gameOver)return;
    if(!paused){stopRound();render();return;}
    if(!started){
      roundName=savePlayerName();
      if(!roundName){playerName.focus();return;}
      started=true;
    }
    paused=false;
    $('message').textContent='';
    clearInterval(timer);
    timer=setInterval(()=>{
      if(paused||stuck||advanceTimer)return;
      time-=.25;
      $('time').textContent=Math.ceil(time);
      if(time<=0){time=0;end('⌛ 时间到啦');}
    },250);
    render();
  }
  function restart(){clearTimeout(advanceTimer);advanceTimer=0;resetChoice();clearLink();$('notice').textContent='';clearInterval(timer);level=0;time=levels[0].time;score=0;combo=0;hints=3;gameOver=false;started=false;paused=true;roundName='';updateStartState();showIntro();freshBoard();render();resizeCanvas()}
  board.addEventListener('pointerdown',e=>{const tile=e.target.closest('.tile');if(!tile||tile.disabled)return;e.preventDefault();pick(Number(tile.dataset.r),Number(tile.dataset.c));});$('start').onclick=start;$('pause').onclick=start;$('restart').onclick=restart;$('hint').onclick=hint;$('shuffle').onclick=shuffle;$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'♪':'♫'};window.addEventListener('resize',()=>{
    clearLink();
    if(!started&&COLS!==(window.innerWidth<=700?8:10)){freshBoard();render();}
    resizeCanvas();
  });
  for(const [i,{name,time}] of levels.entries()){
    const row=document.createElement('div'),number=document.createElement('b');
    number.textContent=String(i+1).padStart(2,'0');
    row.append(number,`${name} · ${time} 秒`);
    $('stages').appendChild(row);
  }
  sortScores();
  showScores();
  function showIntro(){
    $('message').innerHTML=`准备进入${levels[0].name}<small>${levels[0].guide}</small>`;
  }
  showIntro();
  freshBoard();time=levels[0].time;render();resizeCanvas();updateStartState();
})();
