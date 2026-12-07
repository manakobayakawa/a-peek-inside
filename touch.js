(() => {
  'use strict';

  const active = new WeakMap();
  const assets = new Map();
  const scriptRoot = new URL('./art/', document.currentScript?.src || document.baseURI);
  const dimensions = { nemu:[490,300], lilac:[476,302], rose:[455,420], moss:[445,363], plum:[493,467] };
  const gripPoints = { nemu:[.21,.66], lilac:[.26,.62], rose:[.20,.33], moss:[.82,.55], plum:[.24,.41] };
  // Centre and radii of each face. Eyes and mouth travel as one soft patch.
  const faces = { nemu:[.69,.57,.155,.18], lilac:[.78,.43,.16,.19], rose:[.66,.33,.15,.15],
    moss:[.23,.69,.165,.18], plum:[.82,.75,.15,.14] };
  // An ear yields broadly, a crest holds its form, and a long canopy swings back.
  const materials = {
    nemu:{radius:.31, spring:170, damping:12, yield:.83},
    lilac:{radius:.35, spring:116, damping:9.5, yield:.82},
    rose:{radius:.29, spring:141, damping:11.4, yield:.84},
    moss:{radius:.28, spring:170, damping:17, yield:.83},
    plum:{radius:.32, spring:127, damping:14, yield:.90}
  };
  const maskCache=new WeakMap();
  function silhouette(image) {
    if(maskCache.has(image))return maskCache.get(image);
    const side=48, sample=document.createElement('canvas');
    sample.width=side;sample.height=side;
    const ctx=sample.getContext('2d',{willReadFrequently:true});
    if(!ctx)return null;
    let pixels;
    try {ctx.drawImage(image,0,0,side,side);pixels=ctx.getImageData(0,0,side,side).data;}
    catch {return null;}
    const at=(u,v)=>pixels[(Math.min(side-1,Math.max(0,Math.floor(v*side)))*side+
      Math.min(side-1,Math.max(0,Math.floor(u*side))))*4+3]>76;
    const surface=[];
    for(let j=0;j<side;j++)for(let i=0;i<side;i++){
      const u=(i+.5)/side,v=(j+.5)/side;
      if(at(u,v)&&(i===0||j===0||i===side-1||j===side-1||
        !at(u-1/side,v)||!at(u+1/side,v)||!at(u,v-1/side)||!at(u,v+1/side)))surface.push([u,v]);
    }
    const shape={at,surface};maskCache.set(image,shape);return shape;
  }
  const clamp = (x, min, max) => Math.min(max,Math.max(min,x));
  const ease = x => x*x*(3-2*x);

  function asset(key) {
    if (!assets.has(key)) {
      const img = new Image();
      img.decoding = 'async';
      assets.set(key,new Promise((resolve,reject) => {
        img.onload = () => resolve(img);
        img.onerror = () => { assets.delete(key); reject(new Error('Illustration unavailable')); };
        img.src = new URL(key+'.webp',scriptRoot).href;
      }));
    }
    return assets.get(key);
  }

  // The pattern coordinates are painted on each body, away from its face. Both
  // members of a comparison pair use the same textured base and silhouette.
  const markings = {
    nemu: {spots:[[.146,.624,.074],[.294,.438,.07],[.372,.675,.082],[.466,.488,.05]],
      strokes:[[.231,.448,.265],[.258,.580,.325],[.245,.720,.25]], angle:-20, width:.061},
    lilac:{spots:[[.137,.702,.073],[.269,.505,.085],[.363,.691,.062],[.423,.323,.057]],
      strokes:[[.308,.405,.235],[.273,.567,.32],[.222,.723,.258]], angle:-33, width:.060},
    rose: {spots:[[.105,.351,.052],[.235,.275,.061],[.361,.195,.05],[.484,.144,.045]],
      strokes:[[.304,.192,.194],[.281,.277,.239],[.253,.365,.175]],angle:-20,width:.047},
    moss: {spots:[[.480,.138,.065],[.653,.239,.071],[.780,.400,.079],[.598,.401,.055]],
      strokes:[[.547,.145,.189],[.635,.263,.269],[.720,.389,.218]],angle:-24,width:.055},
    plum: {spots:[[.165,.60,.068],[.286,.426,.071],[.437,.583,.072],[.514,.271,.059]],
      strokes:[[.163,.576,.192],[.288,.539,.245],[.415,.491,.21]],angle:74,width:.053}
  };
  const lobedRose={spots:[[.215,.313,.055],[.363,.201,.06],[.214,.462,.046],[.337,.626,.063]],
    strokes:[[.281,.260,.196],[.214,.458,.22],[.321,.626,.222]],angle:-12,width:.051};
  const portraits=new Map();
  const specFor=id=>window.NemuCreatures?.byId?.(id);
  const portraitURL = id => new URL('portraits/'+encodeURIComponent(id)+'.webp',scriptRoot).href;

  function paintMask(ctx,spec,w,h) {
    const design=spec.base==='rose'&&spec.shape==='lobes'?lobedRose:markings[spec.base];
    ctx.fillStyle='#fff';ctx.strokeStyle='#fff';ctx.lineCap='round';
    if(spec.pattern==='spot') {
      for(const [u,v,r] of design.spots) {
        ctx.beginPath();ctx.arc(w*u,h*v,r*h,0,Math.PI*2);ctx.fill();
      }
    }else{
      const rad=design.angle*Math.PI/180,dx=Math.cos(rad),dy=Math.sin(rad);
      ctx.lineWidth=h*design.width;
      for(const [u,v,span] of design.strokes) {
        const length=span*h*.5,x=u*w,y=v*h;
        ctx.beginPath();ctx.moveTo(x-dx*length,y-dy*length);ctx.lineTo(x+dx*length,y+dy*length);ctx.stroke();
      }
    }
  }

  function makePortrait(source,spec) {
    const w=source.naturalWidth||source.width,h=source.naturalHeight||source.height;
    const panel=document.createElement('canvas');panel.width=w;panel.height=h;
    const ctx=panel.getContext('2d',{willReadFrequently:true});
    if(!ctx)throw Error('Cannot paint the portrait');
    paintMask(ctx,spec,w,h);
    const mask=ctx.getImageData(0,0,w,h).data;
    ctx.clearRect(0,0,w,h);ctx.drawImage(source,0,0,w,h);
    const pixels=ctx.getImageData(0,0,w,h),data=pixels.data;
    const rotate=(((Number(spec.hue)||0)%360)+360)%360/60;
    const f=faces[spec.base],fx=w*f[0],fy=h*f[1],frx=w*f[2]*1.05,fry=h*f[3];
    for(let i=0;i<data.length;i+=4) {
      if(data[i+3]===0||(!rotate&&mask[i+3]===0))continue;
      let r=data[i],g=data[i+1],b=data[i+2];
      if(rotate) {
        const hi=Math.max(r,g,b),lo=Math.min(r,g,b),range=hi-lo;
        const x=(i>>2)%w,y=Math.floor((i>>2)/w);
        // Eyes and mouth retain the original dark pigment even on aqua skin.
        const faceInk=hi<121&&((x-fx)/frx)**2+((y-fy)/fry)**2<1;
        if(range>3&&!faceInk) {
          let hue=hi===r?(g-b)/range:hi===g?2+(b-r)/range:4+(r-g)/range;
          hue=(hue+rotate+6)%6;
          const mid=lo+range*(1-Math.abs(hue%2-1));
          switch(Math.floor(hue)){
            case 0:r=hi;g=mid;b=lo;break;
            case 1:r=mid;g=hi;b=lo;break;
            case 2:r=lo;g=hi;b=mid;break;
            case 3:r=lo;g=mid;b=hi;break;
            case 4:r=mid;g=lo;b=hi;break;
            default:r=hi;g=lo;b=mid;
          }
        }
      }
      const mark=mask[i+3]/255;
      if(mark) {
        // Dyed velvet keeps the base art's grain, soft light and shadows.
        // The same ink treatment is used for both types of marking.
        const m=mark, intensity=.2126*r+.7152*g+.0722*b;
        const grain=.61+clamp((intensity-145)/900,-.06,.07);
        r=r*(1-m)+m*(r*grain*.85+13);
        g=g*(1-m)+m*(g*grain*.71+9);
        b=b*(1-m)+m*(b*grain*.86+17);
      }
      data[i]=r;data[i+1]=g;data[i+2]=b;
    }
    ctx.putImageData(pixels,0,0);
    return panel;
  }
  function portrait(spec) {
    if(!portraits.has(spec.id)){
      const key=spec.shape==='plain'?spec.base:'forms/'+spec.base+'-'+spec.shape;
      const work=asset(key).then(img=>makePortrait(img,spec))
        // A packaged copy keeps the markings available when pixel reads are restricted.
        .catch(()=>asset('portraits/'+spec.id)).catch(err=>{portraits.delete(spec.id);throw err;});
      portraits.set(spec.id,work);
    }
    return portraits.get(spec.id);
  }
  function fillPortrait(img,id) {
    const spec=specFor(id);
    if(!img)return img;
    if(!spec){
      if(Object.hasOwn(dimensions,id))img.src=new URL(id+'.webp',scriptRoot).href;
      return img;
    }
    if(!img.hasAttribute?.('alt'))img.alt=spec.name+' with '+(spec.pattern==='spot'?'solid round spots.':'short parallel stripes.');
    img.src=portraitURL(spec.id);
    return img;
  }
  window.NemuPortrait=Object.freeze({fill:fillPortrait});

  // All mesh positions use CSS pixels. The same mesh drives both renderers.
  function mesh(cols, rows) {
    const count=(cols+1)*(rows+1);
    const uv=new Float32Array(count*2), xy=new Float32Array(count*2);
    const indices=[];
    for (let j=0;j<=rows;j++) for (let i=0;i<=cols;i++) {
      const k=j*(cols+1)+i;
      uv[2*k]=i/cols; uv[2*k+1]=j/rows;
      if (i<cols && j<rows) {
        const b=k+1,c=k+cols+1,d=c+1;
        indices.push(k,b,c,c,b,d);
      }
    }
    return {uv,xy,indices:new Uint16Array(indices)};
  }

  function glRenderer(canvas, image) {
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:false,premultipliedAlpha:true});
    if (!gl) return null;
    function shader(type, src) {
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error('A drawing shader could not compile');
      return s;
    }
    const vertex=shader(gl.VERTEX_SHADER,'attribute vec2 aXY; attribute vec2 aUV; uniform vec2 uSize; varying vec2 vUV; void main(){ vUV=aUV; gl_Position=vec4(aXY.x*2./uSize.x-1.,1.-aXY.y*2./uSize.y,0.,1.); }');
    const fragment=shader(gl.FRAGMENT_SHADER,'precision mediump float; varying vec2 vUV; uniform sampler2D uImage; void main(){ gl_FragColor=texture2D(uImage,vUV); }');
    const program=gl.createProgram();
    gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Illustration program unavailable');
    gl.useProgram(program);
    const m=mesh(30,28), xy=gl.createBuffer(), uv=gl.createBuffer(), ix=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,uv);gl.bufferData(gl.ARRAY_BUFFER,m.uv,gl.STATIC_DRAW);
    const uvLoc=gl.getAttribLocation(program,'aUV');
    gl.enableVertexAttribArray(uvLoc);gl.vertexAttribPointer(uvLoc,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,xy);gl.bufferData(gl.ARRAY_BUFFER,m.xy.byteLength,gl.DYNAMIC_DRAW);
    const xyLoc=gl.getAttribLocation(program,'aXY');
    gl.enableVertexAttribArray(xyLoc);gl.vertexAttribPointer(xyLoc,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ix);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices,gl.STATIC_DRAW);
    const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const size=gl.getUniformLocation(program,'uSize');
    return {m, draw(w,h) {
      gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(size,w,h);gl.bindBuffer(gl.ARRAY_BUFFER,xy);gl.bufferSubData(gl.ARRAY_BUFFER,0,m.xy);
      gl.drawElements(gl.TRIANGLES,m.indices.length,gl.UNSIGNED_SHORT,0);
    }, destroy() {
      gl.deleteTexture(texture);[xy,uv,ix].forEach(b=>gl.deleteBuffer(b));
      gl.deleteProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }};
  }

  // Each affine patch is clipped to a triangle, with a tiny overlap to avoid
  // hairline seams between adjacent patches on devices without WebGL.
  function canvasRenderer(canvas,img) {
    const ctx=canvas.getContext('2d');
    if (!ctx) return null;
    const m=mesh(13,13), sw=img.naturalWidth||img.width,sh=img.naturalHeight||img.height;
    return {m,draw(w,h,plain,box) {
      const scaleX=canvas.width/w,scaleY=canvas.height/h;
      ctx.setTransform(scaleX,0,0,scaleY,0,0);ctx.clearRect(0,0,w,h);
      if(plain) {ctx.drawImage(img,box.x,box.y,box.w,box.h);return;}
      for(let p=0;p<m.indices.length;p+=3) {
        const a=m.indices[p]*2,b=m.indices[p+1]*2,c=m.indices[p+2]*2;
        const ax=m.xy[a],ay=m.xy[a+1],bx=m.xy[b],by=m.xy[b+1],cx=m.xy[c],cy=m.xy[c+1];
        const u=m.uv[a]*sw,v=m.uv[a+1]*sh;
        const ub=m.uv[b]*sw-u,vb=m.uv[b+1]*sh-v,uc=m.uv[c]*sw-u,vc=m.uv[c+1]*sh-v;
        const det=ub*vc-uc*vb;
        const A=((bx-ax)*vc-(cx-ax)*vb)/det,C=(ub*(cx-ax)-uc*(bx-ax))/det;
        const B=((by-ay)*vc-(cy-ay)*vb)/det,D=(ub*(cy-ay)-uc*(by-ay))/det;
        const tx=(ax+bx+cx)/3,ty=(ay+by+cy)/3;
        const stretch=(x,y) => {const d=Math.hypot(x-tx,y-ty)||1;return [x+1.18*(x-tx)/d,y+1.18*(y-ty)/d];};
        ctx.save();ctx.beginPath();ctx.moveTo(...stretch(ax,ay));ctx.lineTo(...stretch(bx,by));ctx.lineTo(...stretch(cx,cy));ctx.closePath();ctx.clip();
        ctx.transform(A,B,C,D,ax-A*u-C*v,ay-B*u-D*v);
        const sx=Math.max(0,Math.min(u,u+ub,u+uc)-3),sy=Math.max(0,Math.min(v,v+vb,v+vc)-3);
        const ew=Math.min(sw,Math.max(u,u+ub,u+uc)+3)-sx,eh=Math.min(sh,Math.max(v,v+vb,v+vc)+3)-sy;
        ctx.drawImage(img,sx,sy,ew,eh,sx,sy,ew,eh);ctx.restore();
      }
    },destroy(){}};
  }

  function mount(container, options={}) {
    if (!container?.replaceChildren) throw TypeError('An illustration container is required');
    active.get(container)?.destroy();
    const spec=specFor(options.creature);
    const name=spec?.base || (Object.hasOwn(dimensions,options.creature)?options.creature:'nemu');
    const behavior=['peek','return','stay'].includes(options.behavior)?options.behavior:spec?.outcome||'return';
    const compact=options.compact===true;
    const material=materials[name];
    const opening=options.creature==='nemu'&&behavior==='peek';
    const startingGrip=opening?[.63,.16]:gripPoints[name];
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const abort=new AbortController(), listen=(el,event,fn,extra={})=>el.addEventListener(event,fn,{...extra,signal:abort.signal});
    const wrap=document.createElement('div');wrap.className=compact?'nt-widget nt-compact':'nt-widget';
    wrap.innerHTML='<div class="nt-field"><img class="nt-static" alt=""><canvas class="nt-canvas" aria-hidden="true"></canvas><img class="nt-peek" alt=""><img class="nt-hand" alt=""><svg class="nt-marks" viewBox="0 0 30 26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5q7 1 11 6M3 16q5 0 9 3"/></svg><button type="button" class="nt-hit"></button><button type="button" class="nt-action"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 13.8 14 3.3m-4.2 0h4.3v4.2M3.5 10v3.8h3.8"/><path d="M9.5 16.7c3 .3 6.5-1.8 7.3-5.2"/></svg><span></span></button><span class="nt-live" aria-live="polite" aria-atomic="true"></span></div>';
    container.replaceChildren(wrap);
    const field=wrap.firstElementChild, find=sel=>wrap.querySelector(sel);
    let canvas=find('canvas'),hand=find('.nt-hand'),peek=find('.nt-peek'),fallback=find('.nt-static');
    const marks=find('.nt-marks'),hit=find('.nt-hit'),button=find('.nt-action'),buttonText=button.querySelector('span'),live=find('.nt-live');
    button.hidden=compact;
    const actionLabel=behavior==='peek'?'Peek inside':'Try a stretch';
    hit.setAttribute('aria-label',options.label||actionLabel);buttonText.textContent=actionLabel;
    const tag=options.label || (behavior==='peek'?'Lift the soft forehead fold above Nemu’s eyes':'Stretch and release the creature');
    fallback.alt=tag;
    if(spec&&!opening)fillPortrait(fallback,spec.id);else fallback.src=new URL(name+'.webp',scriptRoot).href;

    let w=1,h=1,box={x:0,y:0,w:1,h:1},grip=[...startingGrip],phase='rest',destroyed=false;
    let drag={x:0,y:0}, target={x:0,y:0}, velocity={x:0,y:0},pressure=0,focus=null;
    let down=null,phaseAt=0,last=0,raf=0,renderer=null,hover=null,peekAlpha=0,releases=0,handReady=false,peekReady=false;
    let finalX=0,finalY=0,artSize=[...dimensions[name]],fingerRatio=429/439;
    const fromRight=name==='moss';
    let tipOffset=[0,0],mask=null,restore=behavior==='stay'&&options.initiallyStretched===true;
    let core={x:0,y:0},releaseDrag={x:0,y:0},sampledSpeed={x:0,y:0};
    const copy=v=>({x:v.x,y:v.y});
    function defaultPull() {
      const sideRoom=Math.max(12,fromRight?w-box.x-box.w-4:box.x-4);
      if(opening)return {x:-.13,y:-Math.min(.43,Math.max(24,box.y-9)/box.h)};
      return {x:(fromRight?1:-1)*Math.min(.65,sideRoom/box.h*.98),y:name==='plum'?-.14:-.073};
    }
    function claimFrame(){if(!raf&&!destroyed)raf=requestAnimationFrame(step);}
    function place(el,x,y,width,height) {
      el.style.left=x+'px';el.style.top=y+'px';el.style.width=width+'px';el.style.height=height+'px';
    }
    function location(e) {
      const b=field.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top};
    }
    function measure() {
      if(destroyed)return;
      w=field.clientWidth||1;h=field.clientHeight||1;
      const [iw,ih]=artSize;
      const widthShare=compact?.76:clamp(.55+(iw/ih-.92)*.17,.54,behavior==='peek'?.70:.67);
      const ratio=Math.min((w*widthShare)/iw,(h*(compact?.86:behavior==='peek'?.78:.74))/ih);
      const ihp=ih*ratio,iwp=iw*ratio;
      box={x:w*(compact?(fromRight?.42:.58):behavior==='peek'?.53:.51)-iwp/2,y:h*(compact?.94:.80)-ihp,w:iwp,h:ihp};
      if(restore&&w>1&&h>1) {
        const value=defaultPull();
        drag={x:value.x*material.yield,y:value.y*material.yield};
        target=copy(drag);core=copy(drag);restore=false;
      }
      const dpr=Math.min(2,window.devicePixelRatio||1);
      canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
      place(fallback,box.x,box.y,box.w,box.h);
      const heroW=Math.min(w*.99,h*1.38,box.x+box.w*1.02),heroH=heroW/1.5;
      place(peek,0,Math.max(4,box.y+box.h*.98-heroH*.932),heroW,heroH);
      claimFrame();
    }
    function deform() {
      if(!renderer)return;
      const m=renderer.m,ar=box.w/box.h;
      const mag=Math.hypot(drag.x,drag.y),coreMag=Math.hypot(core.x,core.y);
      const age=phase==='release'?(performance.now()-phaseAt)/1000:10;
      const waveEnergy=!reduce.matches&&age<.63?Math.exp(-6.7*age):0;
      const plain=mag<.00025&&coreMag<.0003&&pressure<.002&&waveEnergy<.005;
      const [fx,fy,frx,fry]=faces[name];
      const dx=mag>.002?drag.x/mag:0,dy=mag>.002?drag.y/mag:0;
      const relLength=Math.hypot(releaseDrag.x,releaseDrag.y);
      const radius=material.radius+.07*Math.min(1,mag);
      // The pressed material indents inward; a neighbouring ring bulges a little.
      const inwardX=(.50-grip[0])*ar,inwardY=.72-grip[1];
      const inwardLength=Math.hypot(inwardX,inwardY);
      const nx=inwardLength>.075?inwardX/inwardLength:0,ny=inwardLength>.075?inwardY/inwardLength:1;
      function displacement(u,v) {
        const rx=(u-grip[0])*ar,ry=v-grip[1],r2=rx*rx+ry*ry;
        const along=rx*dx+ry*dy,cross=-rx*dy+ry*dx;
        // Longitudinal tension runs back to the opposite side. Transverse material
        // gathers into a neck rather than shifting the entire sprite sideways.
        const lateral=Math.exp(-cross*cross/(radius*radius*1.75));
        const behind=Math.max(0,-along);
        const weight=lateral*Math.exp(-behind/(radius*.87+.13*mag));
        const ground=1-ease(clamp((v-.72)/.25,0,1))*.983*
          ease(clamp((1-grip[1])/.25,0,1));
        const pin=weight*ground;
        const shoulder=(1-Math.exp(-r2/.060))*.53;
        const moveX=drag.x+(core.x-drag.x)*shoulder;
        const moveY=drag.y+(core.y-drag.y)*shoulder;
        const squeeze=cross*pin*Math.min(.42,mag*.65);
        const indentation=pressure*Math.exp(-r2/.012)*.052;
        const rim=pressure*Math.exp(-r2/.036)*.18;
        let x=(moveX*pin+dy*squeeze+(nx*indentation+rx*rim)*ground);
        let y=(moveY*pin-dx*squeeze+(ny*indentation+ry*rim)*ground);
        if(waveEnergy>.005&&relLength>.025){
          const distance=Math.sqrt(r2);
          const ripple=Math.sin((age-distance*.16)*23)*waveEnergy*
            Math.min(.057,relLength*.12)*Math.exp(-distance*2.05)*ground;
          if(age>distance*.16){x+=ripple*releaseDrag.x/relLength;y+=ripple*releaseDrag.y/relLength;}
        }
        return [x*box.h,y*box.h];
      }
      const faceShift=plain?[0,0]:displacement(fx,fy);
      tipOffset=plain?[0,0]:displacement(grip[0],grip[1]);
      const gripFace=1-ease(clamp((Math.hypot((grip[0]-fx)/frx,(grip[1]-fy)/fry)-.79)/.79,0,1));
      tipOffset[0]+=(faceShift[0]-tipOffset[0])*gripFace;
      tipOffset[1]+=(faceShift[1]-tipOffset[1])*gripFace;
      for(let k=0;k<m.uv.length;k+=2) {
        const u=m.uv[k],v=m.uv[k+1];
        let x=u*box.w,y=v*box.h;
        if(!plain) {
          const delta=displacement(u,v);
          const distance=Math.hypot((u-fx)/frx,(v-fy)/fry);
          const facialArea=1-ease(clamp((distance-.79)/.79,0,1));
          x+=delta[0]+(faceShift[0]-delta[0])*facialArea;
          y+=delta[1]+(faceShift[1]-delta[1])*facialArea;
        }
        m.xy[k]=box.x+x;m.xy[k+1]=box.y+y;
      }
      renderer.draw(w,h,plain,box);
    }
    function render() {
      deform();
      if (!renderer) {
        fallback.style.transformOrigin=(100-grip[0]*100)+'% 90%';
        fallback.style.transform='translate('+drag.x*box.h*.45+'px,'+drag.y*box.h*.25+'px) scale('+(1+Math.abs(drag.x)*.75+pressure*.02)+','+(1+Math.abs(drag.y)*.40-pressure*.035)+')';
      }
      const shownPeek=peekReady?peekAlpha:0;
      canvas.style.opacity=String(1-shownPeek);fallback.style.opacity=renderer?'0':String(1-shownPeek);
      peek.style.visibility=shownPeek>.005?'visible':'hidden';peek.style.opacity=String(shownPeek);
      const center={x:box.x+grip[0]*box.w,y:box.y+grip[1]*box.h};
      let tip=null,alpha=1;
      if((phase==='drag'&&focus)||phase==='demo')tip={x:center.x+(renderer?tipOffset[0]:drag.x*box.h),y:center.y+(renderer?tipOffset[1]:drag.y*box.h)};
      else if(phase==='rest'&&hover&&peekAlpha<.02)tip=opening?center:hover;
      else if(phase==='rest'&&behavior==='peek'&&releases===0) {tip=center;alpha=.92;}
      const show=Boolean(tip&&handReady&&peekAlpha<.03);
      hand.style.visibility=show?'visible':'hidden';hand.style.opacity=String(alpha);
      field.classList.toggle('nt-illustrated',show);
      if(show) {
        const fw=compact?clamp(box.h*.50,48,99):clamp(box.h*.88,119,235),fh=fw*fingerRatio;
        // The jade walker's eyes are on the left. Approach its back from the right.
        hand.style.transform=fromRight?'none':'scaleX(-1)';
        place(hand,tip.x+(fromRight?-1:1)*fw*.058,tip.y-fh*.928,fw,fh);
      }
      const releaseAge=(performance.now()-phaseAt)/1000;
      const showMarks=!reduce.matches && behavior!=='peek' && phase==='release' && releaseAge<.49;
      marks.style.visibility=showMarks?'visible':'hidden';
      if(showMarks){
        const k=clamp(releaseAge/.49,0,1);
        const mx=box.x+grip[0]*box.w+drag.x*box.h-21-7*k;
        const my=box.y+grip[1]*box.h+drag.y*box.h-27-7*k;
        marks.style.transform='translate('+mx+'px,'+my+'px) scale('+(1+k*.23)+')';
        marks.style.opacity=String(.83*(1-k));
      }
      const margin=10;
      const hx=Math.min(box.x,box.x+drag.x*box.h);
      const hy=Math.min(box.y,box.y+drag.y*box.h);
      // Capture gestures only over the creature; page scrolling works around it.
      if(opening) {
        const halo=Math.max(18,box.h*.07);
        place(hit,box.x+box.w*.43,hy-halo,box.w*.50,Math.max(50,box.h*.34+halo));
      } else {
        place(hit,hx-margin,hy-margin,box.w+Math.abs(drag.x)*box.h+2*margin,box.h+Math.abs(drag.y)*box.h+2*margin);
      }
    }
    function announce() {
      releases++;
      buttonText.textContent=behavior==='peek'?'Peek again':'Stretch again';
      live.textContent=behavior==='peek'?'You can see inside Nemu’s head.':behavior==='stay'?'After you let go, the creature stays stretched.':'After you let go, the creature springs back.';
      options.onRelease?.();
    }
    function finish(t) {
      phase='rest';phaseAt=t;focus=null;hover=null;pressure=0;
      if(behavior==='peek')peekAlpha=1;
      if(behavior==='return'){drag={x:0,y:0};target={x:0,y:0};}
      drag=copy(target);core=copy(target);velocity={x:0,y:0};render();announce();
    }
    function release(t) {
      phase='release';phaseAt=t;down=null;focus=null;pressure=0;
      const stay=behavior==='stay';
      releaseDrag=copy(drag);
      const retain=stay?material.yield:0;
      target={x:drag.x*retain,y:drag.y*retain};
      velocity={x:sampledSpeed.x*.12,y:sampledSpeed.y*.12};
      if(reduce.matches || !renderer) {
        drag={...target};
      }
      claimFrame();
    }
    function play(started=false) {
      if(destroyed||phase==='demo'||phase==='release')return;
      if(started!==true)options.onStart?.();
      phase='demo';phaseAt=performance.now();last=phaseAt;
      grip=[...startingGrip];drag={x:0,y:0};core=copy(drag);sampledSpeed=copy(drag);velocity=copy(drag);peekAlpha=0;hover=null;focus=null;
      const value=defaultPull();
      finalX=value.x;finalY=value.y;
      claimFrame();
    }
    function step(t) {
      raf=0;
      if(destroyed)return;
      if(!wrap.isConnected){destroy();return;}
      const dt=Math.min(.032,Math.max(.001,(t-(last||t-16))/1000));last=t;
      const age=(t-phaseAt)/1000,fast=reduce.matches;
      if(phase==='demo') {
        const f=fast?1:ease(clamp((age-.095)/.52,0,1));
        drag.x=finalX*f;drag.y=finalY*f;pressure=fast?0:Math.sin(Math.min(1,age/.22)*Math.PI)*.72;
        if(age>(fast?.12:.78))release(t);
      } else if(phase==='release') {
        const stiff=material.spring,damp=material.damping;
        for(const axis of ['x','y']) {
          velocity[axis]+=(stiff*(target[axis]-drag[axis])-damp*velocity[axis])*dt;
          drag[axis]+=velocity[axis]*dt;
        }
        if(behavior==='peek')peekAlpha=fast?1:ease(clamp(age/.40,0,1));
        if(age>(fast?.09:behavior==='return'?.83:.45)) {finish(t);return;}
      }
      const follow=fast?1:1-Math.exp(-dt*15);
      core.x+=(drag.x-core.x)*follow;core.y+=(drag.y-core.y)*follow;
      render();
      if(phase==='demo'||phase==='release'||(phase==='drag'&&Math.hypot(core.x-drag.x,core.y-drag.y)>.0007))claimFrame();
    }

    function materialPoint(p) {
      let u=clamp((p.x-box.x)/box.w,0,1),v=clamp((p.y-box.y)/box.h,0,1);
      // On a repeat trial the displayed skin may still be stretched. Find the
      // corresponding material point in the current mesh before starting anew.
      if(renderer&&Math.hypot(drag.x,drag.y)>.02) {
        let closest=Infinity;
        const {xy,uv}=renderer.m;
        for(let k=0;k<xy.length;k+=2){
          if(mask&&!mask.at(uv[k],uv[k+1]))continue;
          const distance=(xy[k]-p.x)**2+(xy[k+1]-p.y)**2;
          if(distance<closest){closest=distance;u=uv[k];v=uv[k+1];}
        }
      }
      if(!mask||mask.at(u,v)||!mask.surface.length)return [u,v];
      let nearest=mask.surface[0],closest=Infinity;
      for(const xy of mask.surface) {
        const distance=((xy[0]-u)*box.w)**2+((xy[1]-v)*box.h)**2;
        if(distance<closest){closest=distance;nearest=xy;}
      }
      return [...nearest];
    }
    function travel(amount,lower,upper) {
      const limit=Math.max(.05,Math.min(.96,amount<0?lower:upper)),magnitude=Math.abs(amount);
      // Near the contact the tip stays almost exactly under the pointer. Only
      // the end of its travel softens, keeping the illustrated field in bounds.
      const free=limit*.66;
      return Math.sign(amount)*(magnitude<=free?magnitude:free+(limit-free)*(1-Math.exp(-(magnitude-free)/(limit-free))));
    }
    listen(hit,'pointerdown',e=>{
      if((e.pointerType==='mouse'&&e.button!==0)||down||phase==='demo'||phase==='release')return;
      options.onStart?.();
      const p=location(e);focus=p;hover=null;
      if(behavior==='peek'&&peekAlpha>.5){peekAlpha=0;drag={x:0,y:0};}
      const previous={grip:[...grip],drag:copy(drag)};
      grip=opening?[...startingGrip]:materialPoint(p);
      drag={x:0,y:0};target=copy(drag);core=copy(drag);sampledSpeed=copy(drag);velocity=copy(drag);
      if(opening)focus={x:box.x+grip[0]*box.w,y:box.y+grip[1]*box.h};
      down={id:e.pointerId,x:p.x,y:p.y,previous,max:0,at:performance.now()};
      phase='drag';phaseAt=performance.now();pressure=.8;
      hit.setPointerCapture?.(e.pointerId);claimFrame();
    });
    listen(hit,'pointermove',e=>{
      const p=location(e);
      if(!down){if(phase==='rest'&&e.pointerType!=='touch'){hover=p;claimFrame();}return;}
      if(e.pointerId!==down.id)return;
      focus=p;const x=p.x-down.x,y=p.y-down.y;down.max=Math.max(down.max,Math.hypot(x,y));
      const before=copy(drag),t=performance.now();
      if(opening){
        drag.x=travel(x/box.h,.20,.20);
        drag.y=-travel(Math.max(0,-y)/box.h,0,Math.min(.52,Math.max(24,box.y-9)/box.h));
      }else{
        const left=(box.x+grip[0]*box.w*.24-3)/box.h;
        const right=(w-box.x-box.w+(1-grip[0])*box.w*.24-3)/box.h;
        const up=(box.y+grip[1]*box.h*.38-3)/box.h;
        const below=(h-box.y-box.h+(1-grip[1])*box.h*.58-3)/box.h;
        drag.x=travel(x/box.h,left,right);
        drag.y=travel(y/box.h,up,below);
      }
      const elapsed=Math.max(.012,(t-down.at)/1000);
      sampledSpeed={x:clamp((drag.x-before.x)/elapsed,-2,2),y:clamp((drag.y-before.y)/elapsed,-2,2)};
      down.at=t;
      pressure=.8*Math.exp(-down.max/Math.max(2.8,box.h*.026));claimFrame();
    });
    listen(hit,'pointerup',e=>{
      if(!down||down.id!==e.pointerId)return;
      const isTap=down.max<7||(opening&&-drag.y<.08);
      if(performance.now()-down.at>100)sampledSpeed={x:0,y:0};
      down=null;phase='rest';hover=null;
      if(hit.hasPointerCapture?.(e.pointerId))hit.releasePointerCapture(e.pointerId);
      if(isTap)play(true);else release(performance.now());
    });
    function cancelPointer() {
      if(!down)return;
      grip=down.previous.grip;drag=copy(down.previous.drag);target=copy(drag);core=copy(drag);
      down=null;pressure=0;phase='rest';hover=null;focus=null;claimFrame();
    }
    listen(hit,'pointercancel',cancelPointer);listen(hit,'lostpointercapture',cancelPointer);
    listen(hit,'pointerleave',()=>{if(!down){hover=null;claimFrame();}});
    listen(hit,'click',e=>{if(e.detail===0)play();});
    listen(button,'click',play);
    const resize=new ResizeObserver(measure);resize.observe(field);
    let observer=new MutationObserver(()=>{if(!wrap.isConnected)destroy();});
    observer.observe(document.documentElement,{childList:true,subtree:true});
    function destroy() {
      if(destroyed)return;destroyed=true;cancelAnimationFrame(raf);resize.disconnect();observer.disconnect();abort.abort();
      renderer?.destroy();renderer=null;wrap.remove();if(active.get(container)===api)active.delete(container);
    }
    const api={destroy,play};active.set(container,api);
    measure();
    const texture=spec&&!opening?portrait(spec):asset(name);
    texture.then(img=>{
      if(destroyed)return;
      artSize=[img.naturalWidth||img.width,img.naturalHeight||img.height];mask=silhouette(img);
      try{renderer=glRenderer(canvas,img);}catch{renderer=null;}
      if(!renderer) {
        const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;renderer=canvasRenderer(canvas,img);
      }
      listen(canvas,'webglcontextlost',e=>{
        e.preventDefault();if(destroyed)return;
        const next=canvas.cloneNode(false);canvas.replaceWith(next);canvas=next;
        renderer=canvasRenderer(canvas,img);measure();
      });
      measure();
    }).catch(()=>{fallback.alt=tag;});
    asset('finger').then(img=>{if(!destroyed){hand.src=img.src;fingerRatio=img.naturalHeight/img.naturalWidth;handReady=true;claimFrame();}}).catch(()=>{});
    if(behavior==='peek')asset('peek').then(img=>{if(!destroyed){peek.src=img.src;peekReady=true;claimFrame();}}).catch(()=>{});
    return api;
  }
  window.NemuTouch={mount};
})();
