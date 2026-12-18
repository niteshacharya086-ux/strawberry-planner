var FX = (function(){
  var NS = 'http://www.w3.org/2000/svg', busy = false;

  function T(x,y,z,rx,ry,rz){return 'translate3d('+x+'px,'+y+'px,'+z+'px) rotateX('+rx+'deg) rotateY('+ry+'deg) rotateZ('+rz+'deg)'}
  function rnd(a,b){return a+Math.random()*(b-a)}
  function sgn(){return Math.random()<.5?-1:1}

  /* ----- convex polygon splitting ----- */
  function side(a,b,p){return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])}
  function clip(poly,a,b,s){
    var out=[];
    for(var i=0;i<poly.length;i++){
      var c=poly[i],n=poly[(i+1)%poly.length],sc=side(a,b,c)*s,sn=side(a,b,n)*s;
      if(sc>=0) out.push(c);
      if((sc>=0)!==(sn>=0)){var t=sc/(sc-sn);out.push([c[0]+(n[0]-c[0])*t,c[1]+(n[1]-c[1])*t]);}
    }
    return out;
  }
  function area(p){var a=0;for(var i=0;i<p.length;i++){var j=(i+1)%p.length;a+=p[i][0]*p[j][1]-p[j][0]*p[i][1]}return Math.abs(a/2)}
  function split(W,H,lines){
    var pieces=[[[0,0],[W,0],[W,H],[0,H]]];
    lines.forEach(function(L){
      var next=[];
      pieces.forEach(function(P){
        var A=clip(P,L[0],L[1],1),B=clip(P,L[0],L[1],-1);
        if(A.length>=3&&area(A)>80&&B.length>=3&&area(B)>80) next.push(A,B); else next.push(P);
      });
      pieces=next;
    });
    return pieces;
  }
  function rect(x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]}

  /* ----- build clipped clones of the page ----- */
  function makePieces(page, polys, glass){
    var W=innerWidth,H=innerHeight;
    var wrap=document.createElement('div');
    wrap.style.cssText='position:fixed;inset:0;z-index:10001;perspective:1100px;perspective-origin:50% 40%;pointer-events:none';
    document.body.appendChild(wrap);
    var els=polys.map(function(P,pi){
      var el=document.createElement('div'); el.className='piece';
      el.style.clipPath='polygon('+P.map(function(q){return q[0].toFixed(1)+'px '+q[1].toFixed(1)+'px'}).join(',')+')';
      var cx=0,cy=0; P.forEach(function(q){cx+=q[0];cy+=q[1]}); cx/=P.length; cy/=P.length;
      el.style.transformOrigin=cx+'px '+cy+'px';
      var cl=page.cloneNode(true); cl.classList.add('clone'); cl.removeAttribute('id');
      cl.querySelectorAll('[id]').forEach(function(n){n.removeAttribute('id')});
      cl.style.cssText+=';position:absolute;inset:0;visibility:visible';
      el.appendChild(cl);
      if(glass){
        var pts=P.map(function(q){return q[0].toFixed(1)+','+q[1].toFixed(1)}).join(' ');
        var gl=document.createElementNS(NS,'svg');
        gl.setAttribute('viewBox','0 0 '+W+' '+H); gl.setAttribute('style','position:absolute;inset:0;width:100%;height:100%');
        gl.innerHTML='<defs><linearGradient id="g'+pi+'" gradientUnits="userSpaceOnUse" x1="'+(cx-90)+'" y1="'+(cy-90)+'" x2="'+(cx+90)+'" y2="'+(cy+90)+'" gradientTransform="rotate('+((pi*37)%360)+' '+cx+' '+cy+')"><stop offset="0" stop-color="#cfe9ff" stop-opacity=".02"/><stop offset=".45" stop-color="#fff" stop-opacity=".25"/><stop offset=".55" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#9fd0ff" stop-opacity=".1"/></linearGradient></defs>'
          +'<polygon points="'+pts+'" fill="url(#g'+pi+')"/><polygon points="'+pts+'" fill="none" stroke="#e8f6ff" stroke-opacity=".85" stroke-width="3"/>';
        el.appendChild(gl);
      }
      wrap.appendChild(el);
      return {el:el,cx:cx,cy:cy};
    });
    page.style.visibility='hidden';
    return {wrap:wrap,els:els};
  }
  function finish(page,obj,ms,opts,extra){
    setTimeout(function(){
      obj.wrap.remove(); if(extra) extra.remove();
      page.style.display='none'; busy=false;
      if(opts.onDone) opts.onDone();
    }, ms+120);
  }

  /* ----- synthesized sounds (no audio files) ----- */
  function sfx(kind,enabled){
    if(enabled===false) return;
    try{
      var C=new (window.AudioContext||window.webkitAudioContext)(); if(C.state==='suspended') C.resume();
      var master=C.createGain(); master.gain.value=.9;
      var comp=C.createDynamicsCompressor(); master.connect(comp); comp.connect(C.destination);
      var buf=C.createBuffer(1,C.sampleRate*1.5,C.sampleRate),d=buf.getChannelData(0);
      for(var i=0;i<d.length;i++) d[i]=Math.random()*2-1;
      var t=C.currentTime;
      function env(g,t0,a,pk,dec){g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(pk,t0+a);g.gain.exponentialRampToValueAtTime(.0001,t0+a+dec)}
      function burst(dl,type,f0,f1,q,pk,a,dec){
        var n=C.createBufferSource(),f=C.createBiquadFilter(),g=C.createGain(),t0=t+dl;
        n.buffer=buf;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t0);
        f.frequency.exponentialRampToValueAtTime(f1,t0+a+dec);
        env(g,t0,a,pk,dec);n.connect(f);f.connect(g);g.connect(master);n.start(t0,Math.random()*.5,a+dec+.05);
      }
      function tone(dl,f0,f1,pk,dec){
        var o=C.createOscillator(),g=C.createGain(),t0=t+dl;
        o.frequency.setValueAtTime(f0,t0);o.frequency.exponentialRampToValueAtTime(f1,t0+dec);
        env(g,t0,.005,pk,dec);o.connect(g);g.connect(master);o.start(t0);o.stop(t0+dec+.05);
      }
      if(kind==='shatter'){
        tone(.35,120,36,.9,.6);                         /* boom */
        burst(.35,'highpass',2500,2500,.7,.9,.003,.5);  /* glass snap */
        for(var k=0;k<12;k++) burst(.35+rnd(0,.35),'bandpass',rnd(3500,9000),rnd(3500,9000),3,.25,.002,.05);
        for(var k=0;k<5;k++) burst(rnd(0,.3),'bandpass',rnd(4000,8000),rnd(4000,8000),4,.18,.001,.03); /* cracking */
      }
      if(kind==='dust'){
        burst(0,'bandpass',300,3500,.7,.6,.35,1.1);     /* airy sweep */
        burst(.1,'highpass',3000,6000,.6,.22,.4,1);
      }
      if(kind==='blinds'){
        for(var k=0;k<(sfx.n||10);k++) burst(.28+k*.07,'bandpass',2200,1800,5,.38,.001,.06); /* clack clack */
      }
    }catch(e){}
  }

  /* ================= 1. SHATTER BURST ================= */
  function shatter(page,opts){
    if(busy) return; busy=true; opts=opts||{};
    var W=innerWidth,H=innerHeight,c=[W/2+rnd(-40,40),H/2+rnd(-40,40)];
    /* wedges around the impact point plus outer rings */
    var lines=[],n=9;
    for(var i=0;i<n;i++){var a=(i/n)*Math.PI+rnd(-.18,.18);lines.push([[c[0]-Math.cos(a)*3000,c[1]-Math.sin(a)*3000],[c[0]+Math.cos(a)*3000,c[1]+Math.sin(a)*3000]])}
    for(var j=0;j<4;j++){var a2=rnd(0,Math.PI),r=rnd(160,420),px=c[0]+Math.cos(a2+1.57)*r,py=c[1]+Math.sin(a2+1.57)*r;
      lines.push([[px-Math.cos(a2)*3000,py-Math.sin(a2)*3000],[px+Math.cos(a2)*3000,py+Math.sin(a2)*3000]])}
    var obj=makePieces(page,split(W,H,lines),true);
    /* white cracks spreading from the impact */
    var svg=document.createElementNS(NS,'svg'); svg.setAttribute('class','fx'); svg.style.zIndex='10002'; svg.setAttribute('viewBox','0 0 '+W+' '+H);
    var paths='';
    for(var k=0;k<14;k++){
      var ang=(k/14)*Math.PI*2+rnd(-.2,.2),x=c[0],y=c[1],d='M'+x+' '+y,len=rnd(160,Math.max(W,H)*.6);
      for(var s=0;s<5;s++){ang+=rnd(-.35,.35);x+=Math.cos(ang)*len/5;y+=Math.sin(ang)*len/5;d+=' L'+x.toFixed(1)+' '+y.toFixed(1)}
      paths+='<path d="'+d+'" fill="none" stroke="#fff" stroke-width="'+rnd(1,2.2).toFixed(1)+'" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>';
    }
    svg.innerHTML=paths+'<circle cx="'+c[0]+'" cy="'+c[1]+'" r="8" fill="#fff" opacity="0"/>';
    document.body.appendChild(svg);
    sfx('shatter',opts.sound);
    svg.querySelectorAll('path').forEach(function(p){p.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:320,easing:'cubic-bezier(.1,.8,.3,1)',fill:'forwards'})});
    var ring=svg.querySelector('circle');ring.style.transformOrigin=c[0]+'px '+c[1]+'px';ring.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(11)'}],{duration:420,fill:'forwards'});
    var burstAt=380,longest=0;
    setTimeout(function(){
      svg.animate([{opacity:1},{opacity:0}],{duration:250,fill:'forwards'});
      obj.els.forEach(function(o){
        var vx=o.cx-c[0],vy=o.cy-c[1],m=Math.hypot(vx,vy)||1,dist=rnd(450,1000),dur=rnd(1000,1600),delay=rnd(0,120);
        longest=Math.max(longest,dur+delay);
        var rx=sgn()*rnd(60,220),ry=sgn()*rnd(60,220),rz=sgn()*rnd(10,70),tz=rnd(250,900);
        o.el.animate([
          {transform:T(0,0,0,0,0,0),opacity:1,filter:'brightness(1.6)'},
          {transform:T(vx/m*dist*.3,vy/m*dist*.3+30,tz*.3,rx*.3,ry*.3,rz*.3),opacity:1,filter:'brightness(1.1)',offset:.3},
          {transform:T(vx/m*dist,vy/m*dist+H*.4,tz,rx,ry,rz),opacity:0,filter:'brightness(.8)'}
        ],{duration:dur,delay:delay,easing:'cubic-bezier(.15,.7,.35,1)',fill:'forwards'});
      });
      finish(page,obj,longest,opts,svg);
    },burstAt);
  }

  /* ================= 2. DISINTEGRATE ================= */
  function disintegrate(page,opts){
    if(busy) return; busy=true; opts=opts||{};
    var W=innerWidth,H=innerHeight,ts=Math.max(70,Math.round(Math.max(W,H)/15)),polys=[];
    for(var y=0;y<H;y+=ts) for(var x=0;x<W;x+=ts) polys.push(rect(x,y,Math.min(ts,W-x),Math.min(ts,H-y)));
    var obj=makePieces(page,polys,false),longest=0;
    sfx('dust',opts.sound);
    obj.els.forEach(function(o){
      var delay=(o.cx/W)*1000+rnd(0,380),dur=rnd(1100,1600);
      longest=Math.max(longest,delay+dur);
      o.el.animate([
        {transform:T(0,0,0,0,0,0)+' scale(1)',opacity:1,filter:'blur(0px)'},
        {transform:T(rnd(50,130),-rnd(10,80),0,0,0,sgn()*rnd(5,20))+' scale(.8)',opacity:.7,filter:'blur(2px)',offset:.4},
        {transform:T(rnd(180,380),-rnd(60,220),0,0,0,sgn()*rnd(20,60))+' scale(.4)',opacity:0,filter:'blur(10px)'}
      ],{duration:dur,delay:delay,easing:'ease-in',fill:'forwards'});
    });
    finish(page,obj,longest,opts);
  }

  /* ================= 3. 3D BLINDS ================= */
  function blinds(page,opts){
    if(busy) return; busy=true; opts=opts||{};
    var W=innerWidth,H=innerHeight,n=opts.count||10,vert=!!opts.vertical,polys=[];
    for(var i=0;i<n;i++) polys.push(vert?rect(i*W/n,0,W/n+1,H):rect(0,i*H/n,W,H/n+1));
    var obj=makePieces(page,polys,false),step=70,dur=720;
    sfx.n=n; sfx('blinds',opts.sound);
    obj.els.forEach(function(o,i){
      var r=vert?function(a){return 'rotateY('+a+'deg)'}:function(a){return 'rotateX('+a+'deg)'};
      o.el.animate([
        {transform:r(0),opacity:1,filter:'brightness(1)'},
        {transform:r(60),opacity:1,filter:'brightness(.55)',offset:.7},
        {transform:r(90),opacity:0,filter:'brightness(.4)'}
      ],{duration:dur,delay:i*step,easing:'cubic-bezier(.5,0,.6,1)',fill:'forwards'});
    });
    finish(page,obj,(n-1)*step+dur,opts);
  }

  return {shatter:shatter,disintegrate:disintegrate,blinds:blinds};
})()
window.StrawThemeFX=FX;
