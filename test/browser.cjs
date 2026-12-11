/* npm install --no-save playwright; npx playwright install chromium; node test/browser.cjs [URL] */
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {chromium} = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:8765/';
const widthCases = [[730,698],[390,844],[320,568],[844,390],[1440,900]];
const cases = [];
async function browserChecks() {
  const browser = await chromium.launch({
    executablePath:process.env.CHROMIUM || undefined,
    args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    for (const [width,height] of widthCases) {
      const context = await browser.newContext({viewport:{width,height},hasTouch:width<=600,isMobile:width<=600,deviceScaleFactor:1});
      await context.addInitScript(() => {
        const draw = WebGLRenderingContext.prototype.drawElements;
        WebGLRenderingContext.prototype.drawElements = function(...args) {
          const result = draw.apply(this,args);
          if(window.testGlCorners && this.canvas.id==='gl'){
            const w=this.drawingBufferWidth,h=this.drawingBufferHeight;
            window.lastGlCorners=[[1,1],[w-2,1],[1,h-2],[w-2,h-2]].map(([x,y])=>{
              const c=new Uint8Array(4);this.readPixels(x,y,1,1,this.RGBA,this.UNSIGNED_BYTE,c);return [...c];
            });
          }
          return result;
        };
        const original = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function(...args) {
          if(this.canvas.id==='flat' && args.length===5) window.lastMapDraw = args.slice(1);
          return original.apply(this,args);
        };
      });
      const p = await context.newPage();
      const errors = [];
      p.on('pageerror',e=>errors.push(e.message));
      const variant = new URL(url); variant.searchParams.set('flat','');
      await p.goto(variant.href);
      await p.waitForFunction(() => window.lastMapDraw);
      const approx=(a,b)=>Math.abs(a-b)<1.1;
      const covered=async()=>{
        const [x,y,w,h] = await p.evaluate(()=>window.lastMapDraw);
        assert(x<=.75 && y<=.75 && x+w>=width-.75 && y+h>=height-.75,
          `${width}×${height}: terrain doesn't cover the screen (${[x,y,w,h].join(', ')})`);
      };
      await covered();
      await p.mouse.move(width/2,height/2); await p.mouse.wheel(0,1000);
      await p.waitForTimeout(80); await covered();
      await p.mouse.dblclick(width/2,height/2);
      await p.mouse.move(width/2,height/2); await p.mouse.down();
      await p.mouse.move(0,0,{steps:5}); await p.mouse.up();
      await p.waitForTimeout(80); await covered();
      await p.getByRole('button',{name:'Klaus: reset map'}).click();
      const ticks=p.locator('#timeline .tick'); assert.equal(await ticks.count(),8);
      const xs=await ticks.evaluateAll(ns=>ns.map(n=>{let r=n.getBoundingClientRect();return r.x+r.width/2;}));
      for (const [i,y] of [1386,1387,1389,1393,1395,1397,1398,1400].entries()) {
        assert(approx(xs[i],xs[0]+(xs[7]-xs[0])*(y-1386)/14),`${width}: year ${y} is not on a linear scale`);
      }
      for(let i=0;i<8;i++){
        await ticks.nth(i).click();
        assert.equal(await ticks.nth(i).getAttribute('aria-current'),'step');
        const card=await p.locator('#episode').boundingBox();
        const close=await p.locator('#dismiss').boundingBox();
        const timeline=await p.locator('#timeline').boundingBox();
        if(width<=630 || height<=480){
          assert(card.height<=182,`Phone episode card taller than 182px at ${width}×${height}: ${card.height}px`);
          const actions=await p.locator('#episode .ep-actions button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect()));
          assert(actions.every(a=>a.width>=44&&a.height>=44),'The compact card retains full-size tap targets');
        }
        assert(card && card.x>=0 && card.y>=0 && card.x+card.width<=width+.1 && card.y+card.height<=timeline.y+.1, `Episode card does not fit at ${width}×${height}`);
        assert(close && close.y>=0 && close.y+close.height<=height,`Close control clipped at ${width}×${height}`);
      }
      await p.locator('#sources').click();
      assert(await p.locator('#dialog').isVisible());
      await p.locator('#dialog-close').click();
      assert.equal(await p.evaluate(()=>document.documentElement.scrollHeight),height);
      assert.deepEqual(errors,[]);
      if(process.env.SHOTS) await p.screenshot({path:`${process.env.SHOTS}/flat-${width}x${height}.png`});
      cases.push(`${width}×${height}: full bleed after reset, zoom and pan; linear ticks and eight cards`);
      variant.searchParams.delete('flat'); variant.hash='episode=3';
      await p.goto(variant.href);
      await p.waitForFunction(()=>!!document.documentElement.dataset.renderer);
      assert.equal(await p.locator('html').getAttribute('data-renderer'),'WebGL elevation mesh');
      if(process.env.SHOTS) await p.screenshot({path:`${process.env.SHOTS}/webgl-${width}x${height}.png`});
      const glCovered=async()=>{
        await p.waitForFunction(()=>window.lastGlCorners?.length===4);
        const colors=await p.evaluate(()=>window.lastGlCorners);
        assert(colors.every(c=>c[0]!==23||c[1]!==36||c[2]!==39),`${width}×${height}: clear color at map corner ${JSON.stringify(colors)}`);
      };
      await p.locator('#dismiss').click();
      await p.evaluate(()=>{window.testGlCorners=true});
      await p.mouse.move(width/2,height*.31);
      await p.mouse.wheel(0,-1600); await glCovered();
      await p.mouse.wheel(0,9000); await p.waitForTimeout(70); await glCovered();
      assert.equal(await p.locator('html').getAttribute('data-zoom'),'1.000');
      if(width===390){
        const cdp=await context.newCDPSession(p);
        const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map((x,id)=>({id,x,y:210}))});
        await touch('touchStart',[145,222]); await touch('touchMove',[45,325]); await touch('touchEnd',[]);
        const pinch=Number(await p.locator('html').getAttribute('data-zoom'));
        assert(pinch>2,`Pinch-out didn't zoom the map: ${pinch}`);
        await touch('touchStart',[45,325]); await touch('touchMove',[165,200]); await touch('touchEnd',[]);
        await p.waitForTimeout(80);
        assert.equal(await p.locator('html').getAttribute('data-zoom'),'1.000');
        await glCovered();
      }
      assert.deepEqual(errors,[]);
      await context.close();
    }
  } finally { await browser.close(); }
}
const server = !process.argv[2] && spawn('python3',['-m','http.server','8765','--bind','127.0.0.1'],{stdio:'ignore'});
(async()=>{try{
  if(server)for(let i=0;i<25;i++){if(await fetch(url).then(r=>r.ok).catch(()=>false))break; await new Promise(r=>setTimeout(r,100));}
  await browserChecks(); console.log(cases.join('\n'));
}catch(e){console.error(e);process.exitCode=1;}
finally{if(server)server.kill();}})();
