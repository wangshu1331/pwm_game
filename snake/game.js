(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const SIZE = 20, CELL = 30, SIDE = SIZE * CELL;
  const highKey = 'pwm.snake.high.v1', nameKey = 'pwm.snake.name.v1';
  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function store(key, value) {
    try { localStorage.setItem(key, value); } catch {}
  }

  let high = Math.max(0, Number(read(highKey)) || 0);
  let playerName = (read(nameKey) || '').slice(0, 16);
  let mode = 'ready';
  let snake, food, heading, turns, score, elapsed;
  const BIG_HEART_EVERY = 5, BIG_HEART_VALUE = 40;
  let foodsEaten = 0, growthRemaining = 0;
  const same = (a, b) => a.x === b.x && a.y === b.y;
  function spawnFood() {
    const occupied = new Set(snake.map(({x,y}) => y * SIZE + x));
    const free = [];
    for (let i = 0; i < SIZE * SIZE; i++) {
      if (!occupied.has(i)) free.push(i);
    }
    if (!free.length) return null;
    const index = Phaser.Utils.Array.GetRandom(free);
    const heart = (foodsEaten + 1) % BIG_HEART_EVERY === 0;
    return {x:index % SIZE, y:Math.floor(index / SIZE), heart};
  }
  function resetBoard() {
    snake = [{x:10,y:10},{x:9,y:10},{x:8,y:10}];
    heading = {x:1,y:0};
    turns = [];
    elapsed = score = foodsEaten = growthRemaining = 0;
    food = spawnFood();
  }
  function paintStats() {
    $('score').textContent = score;
    $('high').textContent = high;
    $('player-display').textContent = playerName || '匿名';
  }
  function showMode(next, message = '') {
    mode = next;
    $('overlay').classList.toggle('hidden', mode === 'running');
    $('name-field').hidden = mode === 'paused';
    $('pause').disabled = mode !== 'running' && mode !== 'paused';
    $('pause').textContent = mode === 'paused' ? '继续' : '暂停';
    if (mode === 'running') return;
    $('overlay-title').textContent = {ready:'准备出发', paused:'游戏暂停', over:'本局结束'}[mode];
    $('overlay-text').textContent = message || '方向键、WASD 或滑动转向，吃果实长大。';
    $('start').textContent = {ready:'开始游戏', paused:'继续游戏', over:'再来一局'}[mode];
  }
  function changeDirection(x,y) {
    if (mode !== 'running' || turns.length >= 2) return;
    const last = turns[turns.length - 1] || heading;
    if (x * last.x + y * last.y !== 0) return;
    turns.push({x,y});
  }
  function start() {
    if (mode === 'paused') return showMode('running');
    if (mode !== 'ready' && mode !== 'over') return;
    playerName = $('name').value.trim().slice(0,16);
    store(nameKey, playerName);
    resetBoard();
    paintStats();
    showMode('running');
  }
  function pause() {
    if (mode === 'running') showMode('paused', '准备好后继续。');
    else if (mode === 'paused') showMode('running');
  }
  function step() {
    heading = turns.shift() || heading;
    const next = {x:snake[0].x + heading.x, y:snake[0].y + heading.y};
    const willEat = same(next, food);
    const body = willEat ? snake : snake.slice(0, -1);
    if (next.x < 0 || next.x >= SIZE || next.y < 0 || next.y >= SIZE) {
      return showMode('over', '撞到墙壁，本局得分 ' + score);
    }
    if (body.some(part => same(part, next))) {
      return showMode('over', '撞到自己的身体，本局得分 ' + score);
    }
    snake.unshift(next);
    if (!willEat && growthRemaining > 0) {
      growthRemaining--;
      return;
    }
    if (!willEat) {
      snake.pop();
      return;
    }
    const heart = food.heart;
    const reward = heart ? BIG_HEART_VALUE : 10;
    foodsEaten++;
    if (heart) growthRemaining += 3;
    score += reward;
    if (score > high) {
      high = score;
      store(highKey, high);
    }
    paintStats();
    food = spawnFood();
    if (!food) showMode('over', '填满棋盘！本局得分 ' + score);
  }
  const keys = {
    arrowup:[0,-1], w:[0,-1], arrowdown:[0,1], s:[0,1],
    arrowleft:[-1,0], a:[-1,0], arrowright:[1,0], d:[1,0]
  };

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const lerp = (a,b,t) => ({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  const center = ({x,y}) => ({x:(x+.5)*CELL,y:(y+.5)*CELL});

  function drawSnake(g,time) {
    const cells = snake.map(center), spine = [cells[0]];
    // Round each corner inside its cell while keeping straight sections aligned to the grid.
    for (let i=1;i<cells.length-1;i++) {
      const point=cells[i], lead=lerp(point,cells[i-1],.34), exit=lerp(point,cells[i+1],.34);
      spine.push(lead);
      for (let j=1;j<=5;j++) {
        const t=j/5;
        spine.push(lerp(lerp(lead,point,t),lerp(point,exit,t),t));
      }
    }
    if(cells.length>1)spine.push(cells[cells.length-1]);
    const lengths=[0];
    for(let i=1;i<spine.length;i++)lengths.push(lengths[i-1]+Math.hypot(spine[i].x-spine[i-1].x,spine[i].y-spine[i-1].y));
    const length=lengths[lengths.length-1];
    const samples=[];
    for(let i=0,segment=1,count=Math.ceil(length/4);i<=count&&count>0;i++){
      const d=length*i/count;
      while(segment<lengths.length-1&&lengths[segment]<d)segment++;
      const a=spine[segment-1],b=spine[segment],span=lengths[segment]-lengths[segment-1];
      const pos=lerp(a,b,(d-lengths[segment-1])/span);
      const tail=Math.max(0,1-(length-d)/Math.min(length,CELL*2.4));
      samples.push({pos,nx:(a.y-b.y)/span,ny:(b.x-a.x)/span,r:9.6*(1-tail**2.2)+.6});
    }
    const edge=(s,t,dy=0)=>({x:s.pos.x+s.nx*s.r*t,y:s.pos.y+s.ny*s.r*t+dy});
    const ribbon=(from,to,color,dy=0)=>{
      const sides=samples.map(s=>edge(s,from,dy)).concat(samples.slice().reverse().map(s=>edge(s,to,dy)));
      if(sides.length>=4)g.fillStyle(color).fillPoints(sides,true);
    };
    ribbon(-1,1,0x101e1c,3);
    ribbon(-1,1,0x36563b);
    ribbon(-.63,.63,0x6f8e4c);
    ribbon(-.24,.24,0x8eaa61);
    for(let i=4;i+3<samples.length;i+=4){
      const a=samples[i-2],b=samples[i],c=samples[i+2];
      g.fillStyle(0x394d32).fillPoints([edge(a,0),edge(b,.8),edge(c,0),edge(b,-.8)],true);
      g.lineStyle(1.1,0xb5cc81,.55).lineBetween(edge(a,0).x,edge(a,0).y,edge(b,.8).x,edge(b,.8).y);
    }

    const {x,y}=cells[0], hx=heading.x,hy=heading.y;
    const at=(u,v)=>({x:x+u*hx-v*hy,y:y+u*hy+v*hx});
    const shape=(outline,color)=>g.fillStyle(color).fillPoints(outline.map(([u,v])=>at(u,v)),true);
    const dot=(u,v,r,color)=>{const p=at(u,v);g.fillStyle(color).fillCircle(p.x,p.y,r);};
    if(mode==='running'&&!reduceMotion.matches&&time%2400<280){
      const a=at(9,0),b=at(13,0),c=at(14.5,-1.8),d=at(14.5,1.8);
      g.lineStyle(1.4,0xff8194).lineBetween(a.x,a.y,b.x,b.y)
        .lineBetween(b.x,b.y,c.x,c.y).lineBetween(b.x,b.y,d.x,d.y);
    }
    shape([[-11,-7],[-5,-11],[2,-11],[8,-8],[11,-4],[11,4],[8,8],[2,11],[-5,11],[-11,7]],0x263f31);
    shape([[-10,-6],[-4,-9],[2,-9],[7,-7],[10,-4],[10,4],[7,7],[2,9],[-4,9],[-10,6]],0x8ca569);
    shape([[-8,0],[-1,-4],[5,-3],[8,0],[5,3],[-1,4]],0x627e49);
    for(const side of [-1,1]){
      dot(3,6*side,3,0x2c3924);
      dot(3,6*side,2.2,0xe9ba59);
      const a=at(2,6*side),b=at(4,6*side);
      g.lineStyle(1.2,0x1d2520).lineBetween(a.x,a.y,b.x,b.y);
      dot(3.9,5.6*side,.65,0xfff3d0);
      dot(8,2.7*side,.9,0x3a5238);
    }
  }

  class SnakeScene extends Phaser.Scene {
    constructor() { super('snake'); }
    create() {
      const grid = this.add.graphics();
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          grid.fillStyle((x + y) % 2 ? 0x102237 : 0x11263d);
          grid.fillRect(x * CELL, y * CELL, CELL - 1, CELL - 1);
        }
      }
      this.pieces = this.add.graphics();
      this.input.on('pointerdown', p => {
        this.swipeOrigin = {x:p.x,y:p.y,id:p.id};
      });
      this.input.on('pointermove', p => this.readSwipe(p));
      this.input.on('pointerup', p => {
        this.readSwipe(p);
        this.swipeOrigin = null;
      });
      this.input.on('pointerupoutside', () => { this.swipeOrigin = null; });
      this.input.keyboard.on('keydown', e => {
        if (e.target instanceof HTMLElement && e.target.matches('input, button, a, textarea, select, [contenteditable]')) return;
        const key = e.key.toLowerCase();
        if (keys[key] && mode === 'running') {
          e.preventDefault();
          changeDirection(...keys[key]);
        } else if (key === ' ' && !e.repeat && (mode === 'running' || mode === 'paused')) {
          e.preventDefault();
          pause();
        }
      });
      this.game.events.on(Phaser.Core.Events.BLUR, () => {
        if (mode === 'running') pause();
      });
      $('start').disabled = false;
    }
    readSwipe(p) {
      const a = this.swipeOrigin;
      if (!a || a.id !== p.id) return;
      const dx = p.x - a.x, dy = p.y - a.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < CELL) return;
      if (Math.abs(dx) > Math.abs(dy)) changeDirection(Math.sign(dx),0);
      else changeDirection(0,Math.sign(dy));
      this.swipeOrigin = {x:p.x,y:p.y,id:p.id};
    }
    update(time, delta) {
      if (mode === 'running') {
        elapsed += Math.min(delta, 100);
        const delay = Math.max(68, 170 - Math.floor(score / 40) * 10);
        if (elapsed >= delay) {
          elapsed -= delay;
          step();
        }
      }
      this.draw(time);
    }
    draw(time) {
      const g = this.pieces;
      g.clear();
      if (food) {
        const x = (food.x + .5) * CELL, y = (food.y + .5) * CELL;
        const pulse = reduceMotion.matches ? 0 : Math.sin(time / 230);
        if (food.heart) {
          const scale = 1 + pulse * .09;
          g.fillStyle(0xff5279,.22).fillCircle(x,y,17 + 2 * pulse);
          const heart=[[-10,-3],[-10,-7],[-7,-10],[-3,-10],[0,-7],[3,-10],[7,-10],[10,-7],[10,-3],[0,11]]
            .map(([px,py])=>({x:x+px*scale,y:y+py*scale}));
          g.fillStyle(0x7c173d,.55).fillPoints(heart.map(p=>({x:p.x+1,y:p.y+2})),true);
          g.fillStyle(0xff3f71).fillPoints(heart,true);
          g.fillStyle(0xffa1b9,.9).fillEllipse(x-4*scale,y-6*scale,4*scale,2*scale);
          g.fillStyle(0xffe3ea).fillCircle(x+3*scale,y-2*scale,1.2*scale);
        } else {
          g.fillStyle(0xff6c9d,.22).fillCircle(x,y,13 + 2 * pulse);
          g.fillStyle(0xff7fa6).fillCircle(x,y,8).fillStyle(0xffdfed).fillCircle(x-2,y-3,2);
        }
      }
      drawSnake(g,time);
    }
  }

  $('name').value = playerName;
  resetBoard();
  paintStats();
  showMode('ready');
  $('start').onclick = () => {
    start();
    if (mode === 'running') $('game').focus({preventScroll:true});
  };
  $('pause').onclick = () => {
    pause();
    if (mode === 'running') $('game').focus({preventScroll:true});
  };
  $('restart').onclick = () => {
    resetBoard();
    paintStats();
    showMode('ready');
  };
  new Phaser.Game({
    type:Phaser.CANVAS,
    parent:'game',
    backgroundColor:'#081524',
    scale:{mode:Phaser.Scale.FIT,width:SIDE,height:SIDE,autoCenter:Phaser.Scale.CENTER_BOTH},
    scene:SnakeScene
  });
})();
