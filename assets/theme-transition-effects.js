var FX = (function(){
  var NS='http://www.w3.org/2000/svg', busy=false;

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
  function split(W,H,lines,minArea){
    var pieces=[[[0,0],[W,0],[W,H],[0,H]]];
    lines.forEach(function(L){
      var next=[];
      pieces.forEach(function(P){
        var A=clip(P,L[0],L[1],1),B=clip(P,L[0],L[1],-1);
        if(A.length>=3&&area(A)>minArea&&B.length>=3&&area(B)>minArea) next.push(A,B); else next.push(P);
      });
      pieces=next;
    });
    return pieces;
  }
  function rect(x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]]}
  function randLines(W,H,n){
    var L=[];
    for(var i=0;i<n;i++){
      var px=rnd(0,W),py=rnd(0,H),a=rnd(0,Math.PI);
      L.push([[px-Math.cos(a)*4000,py-Math.sin(a)*4000],[px+Math.cos(a)*4000,py+Math.sin(a)*4000]]);
    }
    return L;
  }

  /* ----- clipped clones of the page. style: true = glass, 'crease' = paper ----- */
  function makePieces(page,polys,style){
    var W=innerWidth,H=innerHeight;
    var wrap=document.createElement('div');
    wrap.style.cssText='position:fixed;inset:0;z-index:10001;perspective:1100px;perspective-origin:50% 45%;pointer-events:none';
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
      var ov=null;
      if(style){
        var pts=P.map(function(q){return q[0].toFixed(1)+','+q[1].toFixed(1)}).join(' ');
        ov=document.createElementNS(NS,'svg');
        ov.setAttribute('viewBox','0 0 '+W+' '+H); ov.setAttribute('style','position:absolute;inset:0;width:100%;height:100%');
        var rot=(pi*37)%360;
        if(style==='crease'){
          ov.innerHTML='<defs><linearGradient id="c'+pi+'" gradientUnits="userSpaceOnUse" x1="'+(cx-100)+'" y1="'+cy+'" x2="'+(cx+100)+'" y2="'+cy+'" gradientTransform="rotate('+rot+' '+cx+' '+cy+')"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs>'
            +'<polygon points="'+pts+'" fill="url(#c'+pi+')" stroke="#000" stroke-opacity=".45" stroke-width="2"/>';
        }else{
          ov.innerHTML='<defs><linearGradient id="g'+pi+'" gradientUnits="userSpaceOnUse" x1="'+(cx-90)+'" y1="'+(cy-90)+'" x2="'+(cx+90)+'" y2="'+(cy+90)+'" gradientTransform="rotate('+rot+' '+cx+' '+cy+')"><stop offset="0" stop-color="#cfe9ff" stop-opacity=".02"/><stop offset=".45" stop-color="#fff" stop-opacity=".25"/><stop offset=".55" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#9fd0ff" stop-opacity=".1"/></linearGradient></defs>'
            +'<polygon points="'+pts+'" fill="url(#g'+pi+')"/><polygon points="'+pts+'" fill="none" stroke="#e8f6ff" stroke-opacity=".85" stroke-width="3"/>';
        }
        el.appendChild(ov);
      }
      wrap.appendChild(el);
      return {el:el,cx:cx,cy:cy,ov:ov};
    });
    page.style.visibility='hidden';
    return {wrap:wrap,els:els};
  }
  function finish(page,obj,ms,opts,extra,keep){
    setTimeout(function(){
      obj.wrap.remove(); if(extra) extra.remove();
      if(keep) page.style.visibility=''; else page.style.display='none';
      busy=false;
      if(opts.onDone) opts.onDone();
    },ms+120);
  }

  /* ----- synthesized sounds (no audio files) ----- */
  function sfx(kind,opts){
    if(opts&&opts.sound===false) return;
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
        n.buffer=buf;n.loop=true;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t0);
        f.frequency.exponentialRampToValueAtTime(f1,t0+a+dec);
        env(g,t0,a,pk,dec);n.connect(f);f.connect(g);g.connect(master);n.start(t0,Math.random()*.5);n.stop(t0+a+dec+.1);
      }
      function tone(dl,f0,f1,pk,dec){
        var o=C.createOscillator(),g=C.createGain(),t0=t+dl;
        o.frequency.setValueAtTime(f0,t0);o.frequency.exponentialRampToValueAtTime(f1,t0+dec);
        env(g,t0,.005,pk,dec);o.connect(g);g.connect(master);o.start(t0);o.stop(t0+dec+.05);
      }
      if(kind==='shatter'){
        tone(.35,120,36,.9,.6);
        burst(.35,'highpass',2500,2500,.7,.9,.003,.5);
        for(var k=0;k<12;k++) burst(.35+rnd(0,.35),'bandpass',rnd(3500,9000),rnd(3500,9000),3,.25,.002,.05);
        for(var k2=0;k2<5;k2++) burst(rnd(0,.3),'bandpass',rnd(4000,8000),rnd(4000,8000),4,.18,.001,.03);
      }
      if(kind==='wind'){
        burst(0,'bandpass',220,900,.9,.8,.9,1.8);
        burst(.25,'bandpass',900,2400,1.2,.5,1,1.6);
        burst(.7,'highpass',2500,4500,.6,.18,.8,1.3);
      }
      if(kind==='water'){
        burst(0,'lowpass',300,2600,.6,.7,1,2);
        burst(.5,'highpass',1800,3500,.5,.14,.8,1.8);
        for(var k3=0;k3<16;k3++){var f=rnd(300,700);tone(rnd(.2,2.4),f,f*2.2,.13,.09)}
      }
      if(kind==='paper'){
        burst(0,'bandpass',900,500,.8,.28,.2,1.4);
        for(var k4=0;k4<46;k4++){var tt=Math.pow(k4/46,1.3)*1.7;burst(tt,'bandpass',rnd(2500,7000),rnd(2500,7000),2.5,rnd(.15,.4),.001,rnd(.02,.07))}
      }
    }catch(e){}
  }

  /* ================= SHATTER ================= */
  function shatter(page,opts){
    if(busy) return; busy=true; opts=opts||{};
    var W=innerWidth,H=innerHeight,c=[W/2+rnd(-40,40),H/2+rnd(-40,40)];
    var lines=[],n=9;
    for(var i=0;i<n;i++){var a=(i/n)*Math.PI+rnd(-.18,.18);lines.push([[c[0]-Math.cos(a)*3000,c[1]-Math.sin(a)*3000],[c[0]+Math.cos(a)*3000,c[1]+Math.sin(a)*3000]])}
    for(var j=0;j<4;j++){var a2=rnd(0,Math.PI),r=rnd(160,420),px=c[0]+Math.cos(a2+1.57)*r,py=c[1]+Math.sin(a2+1.57)*r;
      lines.push([[px-Math.cos(a2)*3000,py-Math.sin(a2)*3000],[px+Math.cos(a2)*3000,py+Math.sin(a2)*3000]])}
    var obj=makePieces(page,split(W,H,lines,80),true);
    var svg=document.createElementNS(NS,'svg'); svg.setAttribute('class','fx'); svg.style.cssText+=';z-index:10002;width:100%;height:100%;inset:0'; svg.setAttribute('viewBox','0 0 '+W+' '+H);
    var paths='';
    for(var k=0;k<14;k++){
      var ang=(k/14)*Math.PI*2+rnd(-.2,.2),x=c[0],y=c[1],d='M'+x+' '+y,len=rnd(160,Math.max(W,H)*.6);
      for(var s=0;s<5;s++){ang+=rnd(-.35,.35);x+=Math.cos(ang)*len/5;y+=Math.sin(ang)*len/5;d+=' L'+x.toFixed(1)+' '+y.toFixed(1)}
      paths+='<path d="'+d+'" fill="none" stroke="#fff" stroke-width="'+rnd(1,2.2).toFixed(1)+'" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>';
    }
    svg.innerHTML=paths+'<circle cx="'+c[0]+'" cy="'+c[1]+'" r="8" fill="#fff" opacity="0"/>';
    document.body.appendChild(svg);
    sfx('shatter',opts);
    svg.querySelectorAll('path').forEach(function(p){p.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:320,easing:'cubic-bezier(.1,.8,.3,1)',fill:'forwards'})});
    var ring=svg.querySelector('circle');ring.style.transformOrigin=c[0]+'px '+c[1]+'px';
    ring.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(11)'}],{duration:420,fill:'forwards'});
    var longest=0;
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
    },380);
  }

  /* ================= WIND ================= */
  function wind(page,opts){
    if(busy) return; busy=true; opts=opts||{};
    var W=innerWidth,H=innerHeight;
    var polys=split(W,H,randLines(W,H,13),400);
    var obj=makePieces(page,polys,false);
    /* wind streaks */
    var svg=document.createElementNS(NS,'svg'); svg.setAttribute('class','fx'); svg.style.cssText+=';z-index:10002;width:100%;height:100%;inset:0'; svg.setAttribute('viewBox','0 0 '+W+' '+H);
    var s='';
    for(var i=0;i<34;i++){
      var y=rnd(0,H),len=rnd(120,420),x=rnd(-200,W*.6);
      s+='<path d="M'+x+' '+y+' q'+len*.35+' '+rnd(-18,18)+' '+len*.6+' '+rnd(-6,6)+' t'+len*.4+' '+rnd(-10,10)+'" fill="none" stroke="#fff" stroke-opacity="'+rnd(.25,.6).toFixed(2)+'" stroke-width="'+rnd(1,2.6).toFixed(1)+'" stroke-linecap="round" class="st"/>';
    }
    svg.innerHTML=s; document.body.appendChild(svg);
    svg.querySelectorAll('.st').forEach(function(p){
      p.animate([{transform:'translateX(-300px)',opacity:0},{opacity:1,offset:.2},{transform:'translateX('+(W+500)+'px)',opacity:0}],
        {duration:rnd(900,1500),delay:rnd(0,1700),easing:'cubic-bezier(.4,0,.7,1)',fill:'both'});
    });
    sfx('wind',opts);
    var longest=0;
    obj.els.forEach(function(o){
      var delay=(o.cx/W)*1100+rnd(0,300),dur=rnd(1500,2400);
      longest=Math.max(longest,delay+dur);
      var D=rnd(W*.7,W*1.5),A=rnd(40,150),ph=rnd(0,6.28),lift=rnd(-120,60);
      var rz=sgn()*rnd(220,720),rx=sgn()*rnd(90,320),ry=sgn()*rnd(90,320);
      function at(k,fo){
        return {transform:T(D*k+rnd(-8,8),lift*k+A*Math.sin(ph+k*5),rnd(-60,140)*k,rx*k,ry*k,rz*k),
                opacity:k>.8?1-(k-.8)/.2:1,filter:'blur('+(k*2.5).toFixed(1)+'px)',offset:fo};
      }
      o.el.animate([
        {transform:T(0,0,0,0,0,0),opacity:1,filter:'blur(0px)',offset:0},
        {transform:T(-12,4,0,0,0,-1.5),opacity:1,filter:'blur(0px)',offset:.07}, /* the page shudders first */
        at(.3,.3),at(.6,.6),at(.85,.85),at(1,1)
      ],{duration:dur,delay:delay,easing:'cubic-bezier(.5,0,.8,.6)',fill:'forwards'});
    });
    finish(page,obj,longest,opts,svg);
  }

  /* ================= WATER WAVE ================= */
  function water(page,opts){
    if(busy) return; busy=true; opts=opts||{};
    var W=innerWidth,H=innerHeight;
    var obj=makePieces(page,[rect(0,0,W,H)],false),el=obj.els[0].el;
    var svg=document.createElementNS(NS,'svg'); svg.setAttribute('class','fx'); svg.style.cssText+=';z-index:10002;width:100%;height:100%;inset:0'; svg.setAttribute('viewBox','0 0 '+W+' '+H);
    svg.innerHTML='<defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a4f94"/><stop offset=".55" stop-color="#1d8fd6"/><stop offset=".9" stop-color="#6fd6ff"/><stop offset="1" stop-color="#e4f9ff"/></linearGradient><filter id="wb"><feGaussianBlur stdDeviation="3"/></filter></defs>'
      +'<path id="wp" fill="url(#wg)"/><g id="wl" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2"><path/><path/><path/></g>'
      +'<path id="wf" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" filter="url(#wb)" opacity=".9"/>'
      +'<path id="wf2" fill="none" stroke="#fff" stroke-width="2.5" opacity=".95"/>';
    document.body.appendChild(svg);
    var wp=svg.querySelector('#wp'),wf=svg.querySelector('#wf'),wf2=svg.querySelector('#wf2'),wl=svg.querySelectorAll('#wl path');
    sfx('water',opts);
    var bandH=H*.42,F0=-180,F1=H+bandH+140,dur=3000,t0=null,N=60;
    function yf(x,F,T){return F+34*Math.sin(x/W*7+T*5)+16*Math.sin(x/W*13-T*7)+60*(x/W-.5)}
    function yb(x,F,T){return F-bandH+28*Math.sin(x/W*5-T*4)+14*Math.sin(x/W*9+T*6)+60*(x/W-.5)}
    function frame(ts){
      if(!t0) t0=ts;
      var k=Math.min((ts-t0)/dur,1),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2,F=F0+e*(F1-F0),T=(ts-t0)/1000;
      var F_=[],B_=[],xs=[];
      for(var i=0;i<=N;i++){var x=i*W/N;xs.push(x);F_.push(yf(x,F,T));B_.push(yb(x,F,T))}
      var front='',d='M'+xs[0]+' '+B_[0],cp='';
      for(var a=1;a<=N;a++) d+=' L'+xs[a].toFixed(1)+' '+B_[a].toFixed(1);
      for(var b=N;b>=0;b--) d+=' L'+xs[b].toFixed(1)+' '+F_[b].toFixed(1);
      wp.setAttribute('d',d+'Z');
      for(var c=0;c<=N;c++){front+=(c?' L':'M')+xs[c].toFixed(1)+' '+F_[c].toFixed(1);cp+=(c?',':'')+xs[c].toFixed(1)+'px '+F_[c].toFixed(1)+'px'}
      wf.setAttribute('d',front);wf2.setAttribute('d',front);
      [.25,.5,.75].forEach(function(fr,li){
        var s='';for(var q=0;q<=N;q++)s+=(q?' L':'M')+xs[q].toFixed(1)+' '+(B_[q]+(F_[q]-B_[q])*fr).toFixed(1);
        wl[li].setAttribute('d',s);
      });
      /* the page only remains below the front of the wave */
      el.style.clipPath='polygon('+cp+','+(W+5)+'px '+(H+400)+'px,-5px '+(H+400)+'px)';
      if(k<1) requestAnimationFrame(frame);
      else{obj.wrap.remove();svg.remove();page.style.display='none';busy=false;if(opts.onDone)opts.onDone();}
    }
    requestAnimationFrame(frame);
  }

  /* ================= PAPER OPENING ================= */
  function paper(page,opts){
    if(busy) return; busy=true; opts=opts||{};
    var W=innerWidth,H=innerHeight,cx0=W/2,cy0=H/2,crumple=opts.mode==='crumple';
    var polys=split(W,H,randLines(W,H,16),900);
    var obj=makePieces(page,polys,'crease');
    sfx('paper',opts);
    var longest=0;
    obj.els.forEach(function(o){
      var vx=(cx0-o.cx)*.62,vy=(cy0-o.cy)*.62,tz=rnd(-220,280),rx=sgn()*rnd(25,75),ry=sgn()*rnd(25,75),rz=rnd(-28,28),b0=rnd(.45,1.25);
      function st(f,j){ /* f = how crumpled (1 = tight ball, 0 = flat) */
        j=j||0;
        return T(vx*f+rnd(-j,j),vy*f+rnd(-j,j),tz*f,rx*f+rnd(-j,j),ry*f+rnd(-j,j),rz*f)+' scale('+(1-.22*f).toFixed(3)+')';
      }
      function br(f){return 'brightness('+(1+(b0-1)*f).toFixed(2)+')'}
      var dur=rnd(1900,2500),delay=rnd(0,220),frames;
      longest=Math.max(longest,dur+delay);
      if(!crumple){
        frames=[{transform:st(1),filter:br(1),offset:0},{transform:st(.55,10),filter:br(.55),offset:.35},{transform:st(.2,5),filter:br(.2),offset:.7},{transform:st(0),filter:br(0),offset:1}];
      }else{
        frames=[{transform:st(0),filter:br(0),opacity:1,offset:0},{transform:st(.7,8),filter:br(.7),opacity:1,offset:.4},{transform:st(1),filter:br(1),opacity:1,offset:.6},
                {transform:T(vx,vy+H*.9,tz,rx,ry,rz)+' scale(.5)',filter:br(1),opacity:0,offset:1}];
      }
      o.el.animate(frames,{duration:dur,delay:delay,easing:'cubic-bezier(.3,.1,.3,1)',fill:'forwards'});
      if(o.ov) o.ov.animate(crumple?[{opacity:0},{opacity:1,offset:.6},{opacity:1}]:[{opacity:1},{opacity:.8,offset:.35},{opacity:.3,offset:.7},{opacity:0}],{duration:dur,delay:delay,fill:'forwards'});
    });
    finish(page,obj,longest,opts,null,!crumple);
  }

  return {shatter:shatter,wind:wind,water:water,paper:paper};
})();
window.StrawThemeFX=FX;
