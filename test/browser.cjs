/* npm install --no-save playwright; npx playwright install chromium; node test/browser.cjs [URL] */
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {chromium} = require('playwright');
const {characters} = require('../cast/characters.json');
const url = new URL('map.html', process.argv[2] || 'http://127.0.0.1:8765/').href;
const widthCases = [[730,698],[390,844],[320,568],[844,390],[1440,900]];
const cases = [];
async function castChecks(browser) {
  const principals=characters.filter(c=>c.tier==='principal'&&c.image);
  const supporting=characters.filter(c=>c.tier==='supporting'&&(c.thumbnail||c.image));
  const cast=new URL('cast/index.html',url).href;
  const context=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  try {
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(url+'?flat#episode=4');
    for(const control of ['.logo','#marks','#info','.cast-nav','#trailer']){
      const box=await page.locator(control).boundingBox();
      assert(box&&box.x>=0&&box.x+box.width<=320,control+' remains fully visible at 320px');
    }
    await page.getByRole('link',{name:'Cast',exact:true}).click();
    assert.equal(page.url(),cast);
    const fit=()=>page.evaluate(()=>document.documentElement.scrollWidth===document.documentElement.clientWidth);
    assert(await fit(),'cast fits a 320px viewport');
    const index=page.getByRole('navigation',{name:'Jump to a character'});
    assert.equal(await index.getByRole('link').count(),principals.length+1);
    const track=index.locator('.portrait-track');
    const other=index.getByRole('link',{name:'Other characters',exact:true});
    const edges=await index.boundingBox();
    assert(Math.abs(edges.x)<1&&Math.abs(edges.width-320)<1,'the mobile portrait strip reaches both screen edges');
    assert.equal(await track.getByRole('link').last().getAttribute('href'),'#other-characters','Other characters is the final item inside the swipeable strip');
    assert((await other.boundingBox()).x>=edges.x+edges.width,'Other characters starts offscreen on phones');
    const spacing=await track.evaluate(el=>{
      const trackBox=el.getBoundingClientRect();
      const first=el.querySelector('a').getBoundingClientRect();
      const names=[...el.querySelectorAll('a > span:last-child')].map(label=>{
        const link=label.closest('a').getBoundingClientRect(), range=document.createRange();
        range.selectNodeContents(label);
        return [...range.getClientRects()].every(rect=>rect.left>=link.left-.5&&rect.right<=link.right+.5);
      });
      return {left:first.left-trackBox.left, names};
    });
    assert(spacing.left>=15,'the first portrait has breathing room at the screen edge');
    assert(spacing.names.every(Boolean),'visible name text stays within its own link');
    await track.evaluate(el=>{el.scrollLeft=el.scrollWidth});
    const end=await other.boundingBox();
    assert(end.x>=edges.x&&end.x+end.width<=edges.x+edges.width-15,'the last link fits with a right margin after scrolling');
    const named=track.getByRole('link',{name:'Albrecht III'});
    const label=named.locator('span').last();
    const originalName=await label.textContent();
    await label.evaluate(el=>{el.textContent='Albrecht of Mecklenburg, King of Sweden'});
    const wraps=await named.evaluate(link=>{
      const range=document.createRange();
      range.selectNodeContents(link.lastElementChild);
      const bounds=link.getBoundingClientRect(), rects=[...range.getClientRects()];
      return rects.length>2&&rects.every(r=>r.left>=bounds.left-.5&&r.right<=bounds.right+.5);
    });
    assert(wraps,'a longer name wraps instead of touching adjacent portraits');
    await named.tap();
    await page.waitForURL(cast+'#albrecht');
    const landing=await page.locator(':target').boundingBox(), pinned=await index.boundingBox();
    const gap=landing.y-pinned.y-pinned.height;
    assert(gap>=6&&gap<=26,'fragment navigation clears the portrait strip even when a long label makes it taller');
    await label.evaluate((el,text)=>{el.textContent=text},originalName);
    await page.goto(cast);
    await track.evaluate(el=>{el.scrollLeft=0});
    await page.evaluate(()=>{window.castNavigationSentinel=true});
    for (const c of principals) {
      const link=index.getByRole('link',{name:c.name,exact:true});
      const size=await link.boundingBox();
      assert(size.width>=44&&size.height>=44,c.name+' has a full touch target');
      if(c.thumbnail)assert.equal(await link.locator('img').getAttribute('src'),c.thumbnail);
      await link.tap();
      assert.equal(page.url(),cast+'#'+c.slug);
      assert(await page.evaluate(()=>window.castNavigationSentinel),'portrait navigation does not load another document');
      const profile=page.locator(':target');
      assert.equal(await profile.getByRole('heading',{level:2}).textContent(),c.name);
      assert(await profile.evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('.portrait-index').getBoundingClientRect().bottom-1),'the pinned portraits do not cover the profile');
      const image=profile.locator('img');
      assert.equal(await image.count(),c.image?1:0);
      if(c.image){
        assert.equal(await image.getAttribute('alt'),c.imageAlt);
        assert(await image.evaluate(async img=>{await img.decode();return img.naturalWidth>0}));
      }
    }
    await other.tap();
    assert.equal(page.url(),cast+'#other-characters');
    assert.equal(await page.locator('.support-list li').count(),supporting.length);
    for (const c of supporting) {
      const entry=page.locator('#'+c.slug);
      assert.equal(await entry.locator('h4').textContent(),c.name);
      assert.equal(await entry.locator('.support-hook').textContent(),c.hook);
    }
    assert.equal(await page.locator('#maren').count(),0,'profiles without approved images remain unpublished');
    await page.goto(cast+'#evert');
    assert.equal(await page.locator(':target h4').textContent(),'Evert Bode');
    assert(await page.locator(':target').evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('.portrait-index').getBoundingClientRect().bottom-1),'direct links land below the portraits');
    assert(await fit(),'supporting cast fits on phones');
    await page.setViewportSize({width:1440,height:900});
    await page.goto(cast);
    assert(await fit(),'cast fits a desktop viewport');
    assert.equal(await index.getByRole('link').count(),10);
    if(process.env.SHOTS){
      await track.evaluate(el=>{el.scrollLeft=0});
      await page.screenshot({path:`${process.env.SHOTS}/cast-desktop.png`});
      await page.setViewportSize({width:390,height:844});
      await page.screenshot({path:`${process.env.SHOTS}/cast-phone.png`});
      await track.evaluate(el=>{el.scrollLeft=el.scrollWidth});
      await page.screenshot({path:`${process.env.SHOTS}/cast-phone-end.png`});
    }
    const atlas=await context.newPage();
    atlas.on('pageerror',error=>errors.push(error.message));
    await atlas.addInitScript(()=>{
      if(sessionStorage.getItem('cast-test-seeded'))return;
      const canvas=document.createElement('canvas');
      localStorage.setItem('klaus-local-portraits-v1',JSON.stringify({hanne:canvas.toDataURL('image/jpeg')}));
      sessionStorage.setItem('cast-test-seeded','true');
    });
    await atlas.goto(url+'?flat#episode=4');
    const inline=atlas.getByRole('navigation',{name:'Cast in this episode'});
    assert.equal(await inline.getByRole('link').count(),2,'approved portraits are visible without opening the places panel');
    assert.equal(await inline.getByRole('button',{name:'Maren'}).count(),1,'an imported local portrait has no public profile link');
    const inlineKlaus=inline.getByRole('link',{name:'Klaus Störtebeker'});
    const inlineBox=await inlineKlaus.boundingBox();
    assert(inlineBox.width>=44&&inlineBox.height>=44,'inline portrait is comfortably tappable');
    await inlineKlaus.tap();
    await atlas.waitForURL(cast+'#klaus');
    assert.equal(await atlas.locator(':target h2').textContent(),'Klaus Störtebeker');
    await atlas.goBack();
    assert.match(atlas.url(),/#episode=4$/,'Back restores the map episode');
    await atlas.getByRole('button',{name:'Episode places'}).click();
    const klaus=characters.find(c=>c.slug==='klaus');
    if(klaus.thumbnail){
      const face=atlas.locator('#cast [data-character="klaus"] img');
      assert.equal(await face.getAttribute('src'),'cast/'+klaus.thumbnail);
      assert.deepEqual(await face.evaluate(async img=>{
        await img.decode();
        return [img.naturalWidth,img.naturalHeight];
      }),[256,256]);
    }
    const pilot=atlas.locator('#cast [data-character="maren"]');
    assert.match(await pilot.locator('img').getAttribute('src'),/^data:image\/jpeg;base64,/);
    assert(await atlas.evaluate(()=>{
      const saved=JSON.parse(localStorage.getItem('klaus-local-portraits-v1'));
      return saved.maren&&!saved.hanne;
    }),'legacy portrait is stored under the current name');
    await atlas.getByRole('button',{name:'Edit portraits'}).click();
    await atlas.getByRole('dialog').getByRole('button',{name:'Maren'}).click();
    await atlas.getByRole('button',{name:'Remove portrait'}).click();
    assert.equal(await atlas.getByRole('status').filter({hasText:'Portrait removed.'}).count(),1);
    await atlas.getByRole('button',{name:'Close panel'}).click();
    await atlas.getByRole('button',{name:'Episode places'}).click();
    assert.equal(await atlas.locator('#cast [data-character="klaus"]').getAttribute('href'),'cast/index.html#klaus');
    assert.equal(await pilot.count(),0,'the default atlas omits characters without a portrait');
    await atlas.getByRole('button',{name:'Close panel'}).click();
    await atlas.goto(url+'?flat#episode=5');
    await atlas.getByRole('navigation',{name:'Cast in this episode'}).getByRole('link',{name:'Erik of Mecklenburg'}).tap();
    await atlas.waitForURL(cast+'#erik-of-mecklenburg');
    assert.equal(await atlas.locator(':target h4').textContent(),'Erik of Mecklenburg');
    for(const [old,slug] of [['cast/klaus/','klaus'],['cast/other-characters/#erik-of-mecklenburg','erik-of-mecklenburg']]){
      await atlas.goto(new URL(old,url).href);
      await atlas.waitForURL(new URL(`cast/index.html#${slug}`,url).href);
      assert.equal(await atlas.locator(':target').count(),1,`${old} preserves its bookmark`);
    }
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
  cases.push('Cast: full-width mobile strip, wrapped names, final supporting-cast link, measured jumps, old bookmarks and atlas links');
}
async function browserChecks() {
  const browser = await chromium.launch({
    executablePath:process.env.CHROMIUM || undefined,
    args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    await castChecks(browser);
    const compact=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const rulerPage=await compact.newPage();
    await rulerPage.goto(url+'?flat#episode=2');
    const positions=await rulerPage.locator('.tick').evaluateAll(ts=>ts.map(t=>{
      const middle=sel=>{const r=t.querySelector(sel).getBoundingClientRect();return r.y+r.height/2;};
      const n=t.parentElement,line=n.getBoundingClientRect().y+parseFloat(getComputedStyle(n).getPropertyValue('--ruler'));
      return {badge:middle('.episode-no'),line,year:middle('.yr')};
    }));
    assert.equal(positions.length,8);
    for(const p of positions){
      assert(p.badge<p.year,'every episode number should sit above its year');
      assert(Math.abs(p.line-p.year)<Math.abs(p.line-p.badge),'the year should read closer to the ruler than the badge');
    }
    await compact.close();
    cases.push('Ruler: episode seals above the nearby dates on both lanes');

    const refs=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    const chart=await refs.newPage();
    await chart.goto(url+'?flat#episode=4');
    await chart.waitForFunction(()=>document.documentElement.dataset.renderer==='2D relief');
    const visby=chart.locator('[data-city="Visby"]');
    const wismar=chart.locator('[data-city="Wismar"]');
    assert.equal(await visby.locator('.sigil').count(),1,'Visby still carries its Brotherhood pennant');
    assert.equal(await visby.getAttribute('data-mark'),'flag');
    assert.equal(await wismar.locator('.sigil').count(),0,'a reference city has a small dot, not a faction emblem');
    const refStyle=await wismar.evaluate(el=>({
      mark:parseFloat(getComputedStyle(el,'::before').width),
      tap:el.getBoundingClientRect().width,
      animation:getComputedStyle(el,'::before').animationName
    }));
    const cityStyle=name=>chart.locator(`[data-city="${name}"]`).evaluate(el=>{
      const s=getComputedStyle(el,'::before');
      return {size:parseFloat(s.width),fill:s.backgroundColor,outline:s.borderTopWidth,tap:el.getBoundingClientRect().width};
    });
    const major=await cityStyle('Stockholm'), minor=await cityStyle('Bornholm'), inactiveMajor=await cityStyle('Copenhagen');
    assert(major.size>minor.size+4 && inactiveMajor.size>minor.size+2,'city hierarchy is visible even outside the active episode');
    assert.notEqual(major.fill,minor.fill,'major and minor cities use distinct colors');
    assert(major.outline!=='0px'&&minor.outline!=='0px','both kinds of marker have an ink outline');
    assert(minor.tap>=44,'minor cities keep a full touch target');
    assert(refStyle.mark<major.size,'reference stops do not compete with the main cities');
    assert(refStyle.tap>=44,'a small dot still has a full-size touch target');
    assert.equal(refStyle.animation,'none');
    const episodeCopy=await chart.locator('#name').innerText();
    const refCard=await chart.locator('#episode').boundingBox();
    const prior=await wismar.boundingBox();
    assert(prior&&prior.y+prior.height/2<refCard.y,'Wismar should be directly tappable in the overview');
    await chart.touchscreen.tap(prior.x+prior.width/2,prior.y+prior.height/2);
    await chart.waitForURL(/#episode=4&city=Wismar/,{timeout:1800});
    assert.equal(await chart.locator('#name').innerText(),episodeCopy,'a reference tap does not jump to another episode');
    assert.match(await chart.locator('#copy').innerText(),/^Wismar.*Mecklenburg/,'a city tap shows its own description in the card');
    assert.match(await chart.getByRole('status').filter({hasText:'Wismar'}).textContent(),/Mecklenburg/,'city details are announced without stealing focus');
    assert.equal(await chart.locator('.tick[aria-current]').getAttribute('data-ep'),'4');
    await chart.waitForFunction(()=>{
      const r=document.querySelector('[data-city="Wismar"]').getBoundingClientRect();
      const top=document.querySelector('.top').getBoundingClientRect().bottom;
      const bottom=document.querySelector('#episode').getBoundingClientRect().top;
      return Math.abs(r.x+r.width/2-innerWidth/2)<2&&Math.abs(r.y+r.height/2-(top+bottom)/2)<3;
    });
    await chart.goto(url+'?flat#episode=4&city=Bornholm');
    assert.equal(await chart.locator('#name').innerText(),episodeCopy,'a reference-only city link keeps the episode card');
    assert.equal(await chart.locator('[data-city="Bornholm"]').getAttribute('data-picked'),'true');
    assert.match(await chart.locator('#copy').innerText(),/^Bornholm.*island/i,'older city links also restore their description');
    await chart.goto(url+'?flat#episode=5');
    assert.equal(await chart.locator('[data-city="Lübeck"] .sigil').count(),0,'guarantor towns are reference dots, not main stops');
    assert.equal(await chart.locator('[data-city="Stockholm"]').getAttribute('data-mark'),'key');
    assert.match(await chart.locator('#copy').innerText(),/^Seven towns/,'choosing an episode clears the previous city details');
    await chart.getByRole('button',{name:'Episode places'}).tap();
    assert.match(await chart.getByRole('dialog').innerText(),/Guarantor towns[\s\S]*Lübeck/,'supporting towns remain in the dated place list');
    await chart.getByRole('dialog').getByRole('button',{name:'Lübeck',exact:true}).tap();
    assert.match(await chart.locator('#copy').innerText(),/^Lübeck.*guarantee.*1395/,'the places list shows the same city details as the pin');
    assert.equal(await chart.locator('.tick[aria-current]').getAttribute('data-ep'),'5');
    await chart.setViewportSize({width:320,height:568});
    await chart.goto(url+'?flat#episode=4&city=Stockholm');
    assert.match(await chart.locator('#copy').innerText(),/^Stockholm.*Winter 1393–94/,'Stockholm’s note uses the dated relief scene, not the full episode span');
    assert(await chart.locator('#copy').evaluate(el=>el.scrollHeight<=el.clientHeight+1),'the city note is not clipped at 320px');
    await chart.waitForFunction(()=>{
      const pin=document.querySelector('[data-city="Stockholm"]').getBoundingClientRect();
      const header=document.querySelector('.top').getBoundingClientRect().bottom;
      const card=document.querySelector('#episode').getBoundingClientRect().top;
      return Math.abs(pin.x+pin.width/2-innerWidth/2)<2&&Math.abs(pin.y+pin.height/2-(header+card)/2)<3;
    },undefined,{timeout:2000});
    if(process.env.SHOTS)await chart.screenshot({path:`${process.env.SHOTS}/stockholm-phone.png`});
    await refs.close();
    cases.push('Cities: contextual descriptions, direct links and list taps, no episode jumps; existing marker hierarchy preserved');

    for(const mode of ['map-card','card-map','map-timeline','card-only']){
      const phone=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'});
      try{
        const view=await phone.newPage(), cdp=await phone.newCDPSession(view);
        await view.goto(url+'?flat#episode=4');
        await view.waitForFunction(()=>document.documentElement.dataset.renderer==='2D relief');
        const pane=await view.locator('#episode').boundingBox(), ruler=await view.locator('#timeline').boundingBox();
        const m=440,c=pane.y+68,t=ruler.y+44, yy={
          'map-card':[m,c],'card-map':[c,m],'map-timeline':[m,t],'card-only':[c,c]
        }[mode];
        const gesture=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({id,x,y}))});
        await gesture('touchStart',[[154,yy[0],0]]);
        await gesture('touchStart',[[154,yy[0],0],[220,yy[1],1]]);
        for(let j=1;j<=5;j++)await gesture('touchMove',[[154-j*18,yy[0],0],[220+j*18,yy[1],1]]);
        // Lift the left contact first; the remaining contact must not select a slide or year.
        await gesture('touchEnd',[[310,yy[1],1]]);
        await gesture('touchEnd',[]);
        await view.waitForTimeout(100);
        const state=await view.evaluate(()=>({
          scale:visualViewport.scale,zoom:+document.documentElement.dataset.zoom,
          hash:location.hash, active:document.querySelectorAll('[data-scrub=true]').length
        }));
        assert.equal(state.scale,1,mode+' must not magnify the page chrome');
        assert.equal(state.hash,'#episode=4',mode+' must not switch episodes during a pinch');
        assert.equal(state.active,0,mode+' left a drag active');
        if(mode==='card-only')assert.equal(state.zoom,1,'two touches on the card do not move the chart');
        else assert(state.zoom>1.08,mode+' must zoom the chart, not the UI');
        await view.getByRole('button',{name:'Next episode'}).tap();
        await view.waitForURL(/#episode=5/);
        assert.equal(await view.evaluate(()=>visualViewport.scale),1,'the next genuine tap still works');
      }finally{await phone.close();}
    }
    cases.push('Pinch ownership: map/card and map/ruler boundaries, card-only, lift and retap');

    const mobile = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1,reducedMotion:'reduce'});
    const episode = await mobile.newPage();
    await episode.goto(url+'?flat');
    await episode.getByRole('region',{name:'Episode carousel'}).waitFor();
    const flash=await episode.locator('.tick').first().evaluate(el=>getComputedStyle(el).webkitTapHighlightColor);
    assert.equal(flash,'rgba(0, 0, 0, 0)','touch controls must not paint a browser tap overlay');
    const badges=episode.locator('.tick .episode-no');
    assert.equal(await badges.count(),8);
    for(let i=0;i<8;i++)assert(await badges.nth(i).isVisible(),'all episode numbers remain visible');
    await episode.locator('.tick').first().focus();
    await episode.keyboard.press('Tab');
    assert.notEqual(await episode.locator(':focus-visible').evaluate(el=>getComputedStyle(el).outlineStyle),'none');

    assert.match(await episode.locator('#date').innerText(),/Episode 01/);
    await episode.getByRole('button',{name:'Next episode'}).click();
    await episode.getByRole('button',{name:'Next episode'}).click();
    assert.match(await episode.locator('#date').innerText(),/Episode 03.*1389–91/);
    assert.equal(await episode.locator('.tick[aria-current]').getAttribute('data-ep'),'3');
    assert.match(episode.url(),/#episode=3/);
    const r=await episode.locator('#episode-span').boundingBox();
    const first=await episode.locator('.tick[data-ep="1"]').boundingBox();
    const last=await episode.locator('.tick[data-ep="8"]').boundingBox();
    assert(Math.abs(r.width-(last.x-first.x)*2/14)<1,'1389–91 band spans two years on the linear ruler');
    await episode.getByRole('button',{name:'Episode places'}).click();
    const stops=episode.getByRole('dialog');
    assert.match(await stops.innerText(),/1389[\s\S]*Åsle[\s\S]*Lindholm[\s\S]*1391[\s\S]*Wismar[\s\S]*Stockholm/);
    await stops.getByRole('button',{name:'Stockholm',exact:true}).click();
    assert.equal(await episode.locator('[data-city="Stockholm"]').getAttribute('data-picked'),'true');
    assert.match(episode.url(),/city=Stockholm/);
    await episode.waitForFunction(()=>{
      const top=document.querySelector('.top').getBoundingClientRect().bottom;
      const bottom=document.querySelector('#episode').getBoundingClientRect().top;
      const pin=document.querySelector('[data-city="Stockholm"]').getBoundingClientRect();
      return Math.abs(pin.x+pin.width/2-innerWidth/2)<2&&Math.abs(pin.y+pin.height/2-(top+bottom)/2)<3;
    },undefined,{timeout:1500});
    const cdp=await mobile.newCDPSession(episode);
    const card=await episode.locator('#copy').boundingBox();
    const swipe=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x===undefined?[]:[{x,y:card.y+card.height/2}]});
    await swipe('touchStart',card.x+card.width-12); await swipe('touchMove',card.x+34);
    assert.match(await episode.locator('#episode .ep-lead').evaluate(el=>getComputedStyle(el).transform),/matrix.*-\d+/,'card content follows the finger before release');
    await swipe('touchEnd');
    assert.match(await episode.locator('#date').innerText(),/Episode 04/);
    assert.equal(await episode.locator('.tick[aria-current]').getAttribute('data-ep'),'4');
    const ruler=await episode.locator("#timeline").boundingBox();
    const at=async (i)=>{const t=await episode.locator(".tick").nth(i).boundingBox();return t.x+t.width/2};
    const drag=(type,x)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:x===undefined?[]:[{x,y:ruler.y+ruler.height/2}]});
    await drag("touchStart",await at(3));
    const mid=(await at(4)+await at(5))/2-4;
    await drag("touchMove",mid);
    const needle=await episode.locator('#ruler-needle').boundingBox();
    assert(Math.abs(needle.x+needle.width/2-mid)<2,'year needle follows the exact touch, not only episode steps');
    await drag("touchMove",await at(5));
    await episode.waitForFunction(()=>document.querySelector(".tick[aria-current]")?.dataset.ep==="6",{}, {timeout:1600});
    await drag("touchMove",await at(7)); await drag("touchEnd");
    await episode.waitForURL(/#episode=8/);
    assert.equal(await episode.getByRole('button',{name:/Play episode/}).count(),0);
    await episode.goto(url+'?flat#episode=1');
    await episode.getByRole('button',{name:'Episode places'}).click();
    assert.match(await episode.getByRole('dialog').innerText(),/1376.*prologue/i);
    await mobile.close();
    cases.push('Carousel: swipe and arrows, dated city picks, prologue, timeline and URL sync');
    const pan = await browser.newPage({viewport:{width:1200,height:800}});
    await pan.goto(url+'?flat#episode=3');
    await pan.waitForFunction(()=>document.documentElement.dataset.renderer==='2D relief');
    const stockholm=pan.locator('[data-city="Stockholm"]');
    await stockholm.waitFor();
    const original=await stockholm.boundingBox();
    const before=Math.hypot(original.x+original.width/2-600,original.y+original.height/2-400);
    assert(before>30);
    await stockholm.click();
    await pan.waitForFunction((before)=>{
      const r=document.querySelector('[data-city="Stockholm"]').getBoundingClientRect();
      const d=Math.hypot(r.x+r.width/2-600,r.y+r.height/2-400);return d>8&&d<before-3;
    },before,{timeout:1800});
    await pan.waitForFunction(()=>{
      const r=document.querySelector('[data-city="Stockholm"]').getBoundingClientRect();
      return Math.hypot(r.x+r.width/2-600,r.y+r.height/2-400)<2;
    },undefined,{timeout:3000}).catch(async error=>{
      console.error('center state:',pan.url(),await stockholm.boundingBox(),await pan.locator('html').getAttribute('data-zoom'));throw error;
    });
    await pan.mouse.move(600,230);await pan.mouse.wheel(0,-590);
    await pan.waitForFunction(()=>Number(document.documentElement.dataset.zoom)>1.4);
    const zoomKept=await pan.locator('html').getAttribute('data-zoom');
    await pan.locator('.tick').nth(3).click();
    assert.equal(await pan.locator('html').getAttribute('data-zoom'),zoomKept,'jumping episodes leaves the map camera alone');
    await pan.locator('.tick').nth(2).click();
    await pan.getByRole('button',{name:'Episode places'}).click();
    await pan.getByRole('dialog').getByRole('button',{name:'Stockholm',exact:true}).click();
    await pan.waitForFunction(()=>{
      const r=document.querySelector('[data-city="Stockholm"]').getBoundingClientRect();
      return Math.hypot(r.x+r.width/2-600,r.y+r.height/2-400)<2;
    },undefined,{timeout:2000});
    const pin=await stockholm.boundingBox(), pinURL=pan.url();
    await pan.mouse.move(pin.x+pin.width/2,pin.y+pin.height/2);
    await pan.mouse.down();await pan.mouse.move(pin.x+pin.width/2-61,pin.y+pin.height/2-24,{steps:4});await pan.mouse.up();
    await pan.waitForFunction(before=>Math.abs(document.querySelector('[data-city="Stockholm"]').getBoundingClientRect().x-before)>20,pin.x,{timeout:1500});
    assert.equal(pan.url(),pinURL,'dragging from a pin pans without opening that city');

    await pan.close();
    cases.push('City pins: animated desktop centering and unobscured phone placement');

    const weather=await browser.newPage({viewport:{width:730,height:698},reducedMotion:'no-preference'});
    await weather.goto(url+'?flat#episode=4');
    await weather.waitForFunction(()=>document.documentElement.dataset.season==='winter',{},{timeout:2000});
    const sample=()=>weather.locator('#weather').evaluate(c=>c.toDataURL());
    await weather.waitForTimeout(150);
    const flakes=await sample();await weather.waitForTimeout(180);
    assert.notEqual(await sample(),flakes,'weather changes without terrain input');
    await weather.emulateMedia({reducedMotion:'reduce'});
    await weather.waitForTimeout(120);
    const still=await sample();await weather.waitForTimeout(150);
    assert.equal(await sample(),still,'reduced motion stops ambient frames');
    const landPixel=()=>weather.locator('#flat').evaluate(c=>Array.from(c.getContext('2d').getImageData(c.width*.54,c.height*.34,1,1).data));
    const win=await landPixel();
    await weather.locator('.tick').first().click();
    assert.equal(await weather.locator('html').getAttribute('data-season'),'autumn');
    await weather.waitForFunction(win=>{
      const c=document.querySelector('#flat');
      return Array.from(c.getContext('2d').getImageData(c.width*.54,c.height*.34,1,1).data).some((v,i)=>v!==win[i]);
    },win,{timeout:1600});
    assert.equal(await sample(),still,'the waves remain still across seasonal palette changes');
    await weather.close();
    cases.push('Sea and snow animate independently; reduced motion freezes the atmosphere');

    const fixture = await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
    const film=await fixture.newPage(), html=await fetch(url).then(r=>r.text());
    const origin='https://atlas-test.example';
    let embeds=0, thumbnails=0;
    await fixture.route(origin+'/**',route=>route.fulfill({contentType:'text/html',body:html.replace(/(id="links">)[^<]*(<\/script>)/,'$1{"ep3":"M7lc1UVf-VE","ep4":"aaaaaaaaaaa"}$2')}));
    await fixture.route('https://i.ytimg.com/**',route=>{
      thumbnails++;
      return route.request().url().includes('aaaaaaaaaaa')?route.abort():route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#945321"/></svg>'});
    });
    await fixture.route('https://www.youtube-nocookie.com/**',route=>{
      embeds++; return route.fulfill({contentType:'text/html',body:'<title>Local player substitute</title>'});
    });
    await film.goto(origin+'/?flat#episode=2');
    assert.equal(await film.locator('#film-pending').innerText(),'Coming soon');
    assert.equal(await film.locator('#film').isVisible(),false);
    await film.getByRole('button',{name:'Next episode'}).click();
    await film.locator('#film img').waitFor();
    await film.waitForFunction(()=>document.querySelector('#film img')?.naturalWidth>0);
    assert.equal(embeds,0); assert.equal(thumbnails,1);
    await film.getByRole('button',{name:/Play episode 3/i}).click();
    const frame=film.locator('#dialog iframe');
    await frame.waitFor();
    const dimensions=await frame.boundingBox(); assert(dimensions.width>=200&&dimensions.height>=200);
    assert.match(await frame.getAttribute('src'),/embed\/M7lc1UVf-VE.*playsinline=1.*autoplay=1/);
    assert.match(await film.getByRole('link',{name:'Watch on YouTube'}).getAttribute('href'),/watch\?v=M7lc1UVf-VE/);
    await film.locator('#dialog-close').click();
    await frame.waitFor({state:'detached'});
    await film.getByRole('button',{name:'Next episode'}).click();
    await film.waitForFunction(()=>!document.querySelector('#film img'));
    assert(await film.getByRole('button',{name:/Play episode 4/i}).isVisible(),'missing thumbnail preserves the play control');
    assert.equal(await film.evaluate(()=>document.documentElement.scrollHeight),568);
    await fixture.close();
    cases.push('Media: thumbnail renders, click mounts player, player tears down, missing image falls back');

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
