/* CHROMIUM=/path/to/chromium node test/home.cjs [site root URL] */
const assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {chromium} = require('playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8766/');
const chromeArgs = ['--no-sandbox'];

(async () => {
  const server = !process.argv[2] && spawn('python3', ['-m','http.server','8766','--bind','127.0.0.1'], {stdio:'ignore'});
  let browser;
  try {
    if (server) for (let i=0; i<30; i++) {
      if (await fetch(base).then(r=>r.ok).catch(()=>false)) break;
      await new Promise(r=>setTimeout(r,100));
    }
    browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args:chromeArgs});
    const mapDocument=await fetch(new URL('map.html',base));
    const atlas=mapDocument.ok ? await mapDocument.text() : '';
    for (const [width,height] of [[320,568],[390,844],[1280,720],[1366,768],[1440,900]]) {
      const context=await browser.newContext({viewport:{width,height},isMobile:width<600,hasTouch:width<600});
      const page=await context.newPage();
      await context.route('https://www.youtube-nocookie.com/**',route=>route.fulfill({contentType:'text/html',body:'<body style="margin:0;background:#100f0c;color:#f4dfb5;display:grid;place-items:center;height:100vh;font:18px Georgia">YouTube player test</body>'}));
      await page.goto(base.href);
      const title=page.getByRole('heading',{name:'Klaus',exact:true});
      assert.equal(await title.count(),1,'Front page displays the Klaus wordmark');
      await page.evaluate(()=>document.fonts.ready);
      assert(await title.evaluate(e=>document.fonts.check('24px "Klaus Mark"') && getComputedStyle(e).fontFamily.includes('Klaus Mark')));
      const frame=page.locator('iframe[title="Klaus trailer"]');
      assert(await frame.isVisible(),'Trailer is directly embedded');
      const embed=new URL(await frame.getAttribute('src'));
      const fallback=page.getByRole('link',{name:'Watch on YouTube'});
      const watch=new URL(await fallback.getAttribute('href'));
      const config=atlas.match(/id="links">([^<]+)/);
      assert(config,'Map uses the approved film config');
      const trailer=JSON.parse(config[1]).trailer;
      assert.equal(embed.hostname,'www.youtube-nocookie.com');
      assert.equal(embed.pathname,'/embed/'+trailer);
      assert.equal(watch.origin+watch.pathname,'https://www.youtube.com/watch');
      assert.equal(watch.searchParams.get('v'),trailer);
      assert(!embed.searchParams.has('autoplay'));
      const nav=page.getByRole('navigation',{name:'Explore Klaus'});
      const map=nav.getByRole('link',{name:'Explore the map'});
      const cast=nav.getByRole('link',{name:'Meet the characters'});
      const rect=await frame.boundingBox();
      assert(rect.width>=200&&rect.height>=200,"Embedded controls fit on narrow phones");
      assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight),height,
        `Homepage fits at ${width}×${height}`);
      for (const control of [map,cast,fallback]){
        const box=await control.boundingBox();
        assert(box.y>=rect.y+rect.height && box.y+box.height<=height,'All links are visible below the trailer');
        assert(box.height>=44 && box.x>=0 && box.x+box.width<=width);
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      if(process.env.SHOT_DIR)await page.screenshot({path:process.env.SHOT_DIR+'/home-'+width+'.png'});
      await map.focus();
      for (const control of [cast,fallback]) {
        await page.keyboard.press('Tab');
        assert(await control.evaluate(e=>e.matches(':focus-visible') && getComputedStyle(e).outlineStyle!=='none'));
      }
      await map.click();
      assert.equal(new URL(page.url()).pathname,new URL('map.html',base).pathname);
      assert.equal(await page.locator('.tick').count(),8);
      assert.equal(await page.locator('#film-pending').textContent(),'Coming soon');
      await page.goto(base.href);
      await cast.click();
      assert.equal(await page.locator('.portrait-index').count(),1);
      await page.getByRole('link',{name:'Map',exact:true}).click();
      assert.equal(new URL(page.url()).pathname,new URL('map.html',base).pathname);
      const old=new URL('?flat#episode=4&city=Stockholm',base);
      await page.goto(old.href);
      await page.waitForURL(new URL('map.html?flat#episode=4&city=Stockholm',base).href);
      assert.match(await page.locator('#copy').innerText(),/^Stockholm/);
      await context.close();
      console.log(`${width}×${height}: trailer, map/cast links, approved ID, legacy map bookmarks`);
    }
  } finally {
    if(browser)await browser.close();
    if(server)server.kill();
  }
})().catch(e=>{ console.error(e); process.exitCode=1; });
