import { chromium } from "playwright";
const B="http://localhost:3100";
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1440,height:900}});
p.setDefaultTimeout(15000);
const g=()=>p.evaluate(()=>({i:window.__fdicGuide.index,id:window.__fdicGuide.id}));
const dlg=()=>p.locator("[role=alertdialog],[role=dialog]").count();
const clickCard=async(re)=>{const box=await p.evaluate((src)=>{const re=new RegExp(src);const b=[...document.querySelectorAll("[data-guide-ui] button")].find(x=>re.test(x.textContent));const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}},re); await p.mouse.click(box.x,box.y); await p.waitForTimeout(700);};
await p.goto(`${B}/queue?reset=1&as=specialist&guide=queue`); await p.waitForTimeout(2500);
await p.getByRole("button",{name:/Sample and clear all ready/}).click(); await p.waitForTimeout(600);
console.log("in dialog", await g(), "dialogs", await dlg());
await clickCard("Next"); console.log("after mouse Next", await g(), "dialogs", await dlg());
// sign-off note helper
await p.goto(`${B}/case?id=SR-301&as=specialist&guide=matching`); await p.waitForTimeout(2500);
await p.evaluate(()=>{}); 
// jump to sign-note step: submit, switch persona etc. via guide handles
for (const id of ["sr301-verdict","sr301-confidence","sr501-verdict"]) { await p.evaluate(()=>window.__fdicGuide.next()); await p.waitForTimeout(1800); }
console.log(await g());
await p.getByRole("button",{name:"Accept and submit for sign-off"}).click(); await p.waitForTimeout(500);
await p.locator("[role=alertdialog],[role=dialog]").getByRole("button",{name:"Submit for sign-off"}).click(); await p.waitForTimeout(800);
console.log(await g());
await p.getByRole("button",{name:/Switch persona/}).click(); await p.waitForTimeout(400);
await p.getByRole("menuitemradio",{name:/Marcus/}).click(); await p.waitForTimeout(1500);
console.log(await g());
await p.getByRole("link",{name:"SR-301",exact:true}).click(); await p.waitForTimeout(1500);
await p.getByRole("button",{name:"Sign off",exact:true}).click(); await p.waitForTimeout(600);
console.log("sign note", await g());
await clickCard("Type it for me");
console.log("textarea:", await p.locator("[role=alertdialog] textarea,[role=dialog] textarea").inputValue(), "dialogs", await dlg());
await p.locator("[role=alertdialog],[role=dialog]").getByRole("button",{name:"Sign off"}).click(); await p.waitForTimeout(800);
console.log("after sign", await g(), (await p.locator("[data-sonner-toast]").allInnerTexts()).join("|"));
await b.close(); process.exit(0);
