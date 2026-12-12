import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const fixture = { farmer: '+919000000001', shopkeeper: '+919000000002' };
const password = process.env.KHET_TEST_PASSWORD!;
const administrators = [
  ['gitesh_admin', process.env.KHET_FOUNDER_TEST_PASSWORD!],
  ['ritesh_admin', process.env.KHET_COFOUNDER_TEST_PASSWORD!],
] as const;

async function english(page: Page) {
  await page.context().addCookies([{ name:'khet-kahani-language', value:'en', url:'http://127.0.0.1:3162' }]);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang','en');
}

async function login(page: Page, role: keyof typeof fixture, secret = password, identity = fixture[role]) {
  await page.goto(`/login?role=${role}`);
  await english(page);
  await page.getByLabel('Mobile number', { exact:true }).fill(identity);
  await page.getByLabel('Password', { exact:true }).fill(secret);
  await page.locator('main').getByRole('button', { name:'Log in', exact:true }).click();
}

async function register(page: Page, role: keyof typeof fixture, identity = fixture[role]) {
  await page.goto(`/register/${role}`);
  await english(page);
  await page.getByLabel('Full name').fill(`Test Local ${role}`);
  await page.getByLabel('Mobile number').fill(identity);
  const passwordInput = page.getByLabel('Password', { exact:true });
  await page.getByRole('button',{name:'Show password',exact:true}).first().click();
  await expect(passwordInput).toHaveAttribute('type','text');
  await page.getByRole('button',{name:'Hide password',exact:true}).click();
  await expect(passwordInput).toHaveAttribute('type','password');
  await passwordInput.fill(password);
  await page.getByLabel('Confirm password').fill(password);
  const prompt=page.getByTestId('arithmetic-captcha');
  await expect(prompt).toHaveText(/^\d+ \+ \d+$/);
  const [a,b]=(await prompt.textContent())!.split(' + ').map(Number);
  await page.getByLabel('Answer to the security question').fill(String(a+b));
  await page.getByRole('checkbox', { name:/I accept/ }).check();
  await page.getByRole('button', {name:'Create account'}).click();
  await expect(page.getByRole('status').filter({hasText:'Registration succeeded. Save the one-time recovery code now.'})).toBeVisible();
  const recoveryCode = await page.locator('code').innerText();
  expect(recoveryCode).toMatch(/^[A-F0-9]{8}(?:-[A-F0-9]{8}){3}$/);
  await page.getByRole('link', {name:'Continue to your dashboard'}).click();
  await expect(page.getByRole('heading',{name:role==='farmer'?'Farmer dashboard':'Shopkeeper dashboard'})).toBeVisible();
  return recoveryCode;
}

test('farmer solves CAPTCHA, registers, logs out, rejects a bad password and keeps a new session on refresh', async ({page}) => {
  await register(page,'farmer');
  await page.getByRole('button',{name:'Log out'}).click();
  await expect(page).toHaveURL(new RegExp('/$'));
  await login(page,'farmer','wrong-browser-password');
  await expect(page.getByRole('alert')).toBeVisible();
  await login(page,'farmer');
  await expect(page.getByRole('status').filter({hasText:'Login successful.'})).toBeVisible();
  await expect(page).toHaveURL(/dashboard[?]login=1$/);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Farmer dashboard'})).toBeVisible();
  await page.goto('/dashboard/admin');
  await expect(page).toHaveURL(/dashboard$/);
  await page.goto('/dashboard/seeds');
  await page.getByLabel('Full name').fill('Test Local Farmer');
  await page.getByLabel('District',{exact:true}).selectOption('Indore');
  await page.getByLabel('Tehsil').fill('Indore');
  await page.getByLabel('Village').fill('Test village');
  await page.getByLabel(/Show my number to buyers/).check();
  await page.getByRole('button',{name:'Save profile'}).click();
  await expect(page.getByRole('heading',{name:'Add a seed'})).toBeVisible();
  const form=page.locator('.listing-create form').first();
  await form.getByLabel('Crop',{exact:true}).fill('सोयाबीन');
  await form.getByLabel('Variety').fill('Test variety');
  await form.getByLabel('Price (₹ per kg)',{exact:true}).fill('125');
  await form.getByLabel('Available quantity (kg)',{exact:true}).fill('10');
  await form.getByLabel('Seed photo').setInputFiles('public/images/app-192.png');
  await form.getByRole('button',{name:'Save seed'}).click();
  await expect(page.getByText('Changes saved.').first()).toBeVisible();
  await page.goto('/seeds?crop=सोयाबीन&variety=Test+variety&district=Indore');
  await expect(page.getByRole('heading',{name:'सोयाबीन · Test variety'})).toBeVisible();
  await expect(page.getByText('+919000000001')).toBeVisible();
});

test('shopkeeper registers, signs in and publishes a shop and catalogue entry', async ({page}) => {
  await register(page,'shopkeeper');
  await page.getByRole('button',{name:'Log out'}).click();
  await expect(page).toHaveURL(/\/$/);
  await login(page,'shopkeeper');
  await expect(page.getByRole('status').filter({hasText:'Login successful.'})).toBeVisible();
  await expect(page).toHaveURL(/dashboard[?]login=1$/);
  await page.goto('/dashboard/shop');
  await page.getByLabel('Shop name',{exact:true}).fill('Test Local Shop');
  await page.getByLabel('Full address').fill('Test address');
  await page.getByLabel('District',{exact:true}).selectOption('Indore');
  await page.getByLabel('Shop website (optional)').fill('https://example.test');
  await page.getByLabel('Let customers call or WhatsApp this number').check();
  await page.getByLabel('Shop photo').setInputFiles('public/images/app-192.png');
  const location = page.getByText('Tehsil, village, and shop coordinates (optional)', {exact:true});
  await location.click();
  await page.getByLabel('Latitude').fill('22.719845');
  await page.getByLabel('Longitude').fill('75.857321');
  await page.getByRole('button',{name:'Save shop'}).click();
  await expect(page.getByRole('heading',{name:'Add a product'})).toBeVisible();
  await expect.poll(() => page.getByRole('img',{name:'Test Local Shop'}).evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
  const form=page.locator('.listing-create form').first();
  await form.getByLabel('Product name').fill('Test fertiliser');
  await form.getByLabel('Company').fill('Test company');
  await form.getByLabel('Category').selectOption('Pesticide');
  await form.getByLabel('Price (₹)').fill('350');
  await form.getByLabel('Product photo').setInputFiles('public/images/app-192.png');
  await form.getByRole('button',{name:'Save product'}).click();
  await expect(page.getByText('Changes saved.').first()).toBeVisible();
  await expect.poll(() => page.getByRole('img',{name:'Test fertiliser'}).evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
  await page.goto('/shops?q=Test+fertiliser&district=Indore');
  await expect(page.getByRole('heading',{name:'Test Local Shop'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Test fertiliser'})).toBeVisible();
  await expect.poll(() => page.getByRole('img',{name:'Test Local Shop'}).evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText('+919000000002')).toBeVisible();
  await expect(page.getByRole('link',{name:'Shop website (optional)'})).toHaveAttribute('href','https://example.test/');
  await page.getByRole('link',{name:'View shop'}).click();
  await expect(page.getByRole('heading',{name:'Test fertiliser'})).toBeVisible();
  const detailPhoto=page.getByRole('img',{name:'Test fertiliser'});
  await detailPhoto.scrollIntoViewIfNeeded();
  await expect.poll(() => detailPhoto.evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole('button',{name:'Show map',exact:true})).toBeVisible();
});

test('recovery code works once and a farmer can permanently erase their account', async ({page}) => {
  const identity = '+919000000003';
  const recoveryCode = await register(page,'farmer',identity);
  await page.getByRole('button',{name:'Log out'}).click();
  const recoveredPassword = `${password}-recovered`;
  const replayPassword = `${password}-replayed`;
  await page.goto('/recover-account');
  await english(page);
  await page.getByLabel('Mobile number',{exact:true}).fill(identity);
  await page.getByLabel('Account recovery code',{exact:true}).fill(recoveryCode);
  await page.getByLabel('New password',{exact:true}).fill(recoveredPassword);
  await page.getByLabel('Confirm password',{exact:true}).fill(recoveredPassword);
  await page.getByRole('button',{name:'Recover password',exact:true}).click();
  await expect(page.getByRole('status').filter({hasText:'If the details matched an account, its password has been changed.'})).toBeVisible();
  await login(page,'farmer',password,identity);
  await expect(page.getByRole('alert')).toBeVisible();
  await login(page,'farmer',recoveredPassword,identity);
  await expect(page.getByRole('status').filter({hasText:'Login successful.'})).toBeVisible();
  await page.getByRole('button',{name:'Log out'}).click();
  await page.goto('/recover-account');
  await english(page);
  await page.getByLabel('Mobile number',{exact:true}).fill(identity);
  await page.getByLabel('Account recovery code',{exact:true}).fill(recoveryCode);
  await page.getByLabel('New password',{exact:true}).fill(replayPassword);
  await page.getByLabel('Confirm password',{exact:true}).fill(replayPassword);
  await page.getByRole('button',{name:'Recover password',exact:true}).click();
  await expect(page.getByRole('status').filter({hasText:'If the details matched an account, its password has been changed.'})).toBeVisible();
  await login(page,'farmer',replayPassword,identity);
  await expect(page.getByRole('alert')).toBeVisible();
  await login(page,'farmer',recoveredPassword,identity);
  await expect(page.getByRole('heading',{name:'Farmer dashboard'})).toBeVisible();
  await page.goto('/dashboard/settings');
  const deletionForm=page.locator('form').filter({hasText:'Type DELETE to confirm'});
  await deletionForm.getByLabel('Current password',{exact:true}).fill(recoveredPassword);
  await deletionForm.getByLabel('Type DELETE to confirm',{exact:true}).fill('DELETE');
  await deletionForm.getByRole('button',{name:'Delete account permanently',exact:true}).click();
  await expect(page).toHaveURL(/\/login\?deleted=1$/, {timeout:30_000});
  await expect(page.getByRole('status').filter({hasText:'Your account and its associated data have been deleted.'})).toBeVisible();
  await login(page,'farmer',recoveredPassword,identity);
  await expect(page.getByRole('alert')).toBeVisible();
});

async function adminLogin(page: Page, username: string, secret: string) {
  await page.goto('/admin/login');
  await english(page);
  await page.getByLabel('Admin ID').fill(username);
  await page.getByLabel('Password',{exact:true}).fill(secret);
  await page.locator('main').getByRole('button',{name:'Log in',exact:true}).click();
}

for (const [username, replacement] of administrators) {
  test(`${username} rotates its own temporary password and reaches the admin dashboard`, async ({page}) => {
    const credentials=JSON.parse(await readFile(process.env.KHET_LOCAL_ADMIN_FILE!,'utf8'));
    await adminLogin(page,username,credentials[username]);
    await expect(page).toHaveURL(/change-password[?]login=1$/);
    await page.getByLabel('Current password').fill(credentials[username]);
    await page.getByLabel('New password',{exact:true}).fill(replacement);
    await page.getByLabel('Confirm password').fill(replacement);
    await page.getByRole('button',{name:'Change password',exact:true}).click();
    await expect(page).toHaveURL(/\/login\?role=admin&changed=1$/);
    await adminLogin(page,username,replacement);
    await expect(page).toHaveURL(/admin[?]login=1$/);
    await expect(page.getByRole('status').filter({hasText:'Login successful.'})).toBeVisible();
    await expect(page.getByRole('heading',{name:'Admin control panel',exact:true})).toBeVisible();
    await expect(page.getByRole('heading',{name:'Contact and community settings'})).toBeVisible();
    if(username === 'gitesh_admin') {
      await page.getByRole('link',{name:/Manage mandi rates/}).click();
      await page.getByLabel('Mandi name',{exact:true}).fill('Test Local Mandi');
      await page.getByLabel('District',{exact:true}).first().selectOption('Indore');
      await page.getByRole('button',{name:'Save mandi',exact:true}).first().click();
      await page.getByLabel('Choose a mandi').selectOption({label:'Test Local Mandi'});
      await page.getByLabel('Mandi rate photograph').setInputFiles('public/images/app-192.png');
      await page.getByRole('button',{name:'Publish photo'}).click();
      await expect(page.getByRole('status').filter({hasText:'Changes saved.'})).toHaveCount(2);
      await page.goto('/mandi?today=1');
      await page.getByRole('article').filter({hasText:'Test Local Mandi'}).getByRole('link',{name:'View mandi details'}).click();
      await expect(page.getByRole('heading',{name:'Test Local Mandi'})).toBeVisible();
      await expect.poll(() => page.getByRole('img',{name:'Mandi rate photograph'}).first().evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
    }
  });
}

test('administrator reauthenticates before deleting a farmer account', async ({page}) => {
  await register(page,'farmer','+919000000004');
  await page.getByRole('button',{name:'Log out'}).click();
  const adminPassword = process.env.KHET_FOUNDER_TEST_PASSWORD!;
  await adminLogin(page,'gitesh_admin',adminPassword);
  await expect(page).toHaveURL(/admin[?]login=1$/);
  await page.locator('#accounts').scrollIntoViewIfNeeded();
  const account = page.locator('#accounts li').filter({hasText:'Farmer'}).first();
  await expect(account).toBeVisible();
  const accountId = await account.locator('code').innerText();
  const controls = account.locator('details');
  await controls.locator('summary').click();
  await controls.locator('input[name="currentPassword"]').fill(adminPassword);
  await controls.locator('input[name="confirmation"]').fill('DELETE');
  await controls.locator('form').getByRole('button',{name:'Delete account permanently',exact:true}).click();
  await expect(page.locator('#accounts code').filter({hasText:accountId})).toHaveCount(0,{timeout:30_000});
});

test('anonymous requests cannot access the administrator dashboard', async ({page}) => {
  await page.goto('/dashboard/admin');
  await expect(page).toHaveURL(/\/login\?role=admin$/);
});

test('account and marketplace data persists after process restart', async ({page}) => {
  await login(page,'farmer');
  await expect(page.getByRole('heading',{name:'Farmer dashboard'})).toBeVisible();
  await expect(page.getByRole('status').filter({hasText:'Login successful.'})).toBeVisible();
  await page.goto('/seeds?crop=Soyabean');
  await expect(page.getByText('Test Local Farmer',{exact:true})).toBeVisible();
  await page.goto('/shops?q=Test+fertiliser');
  await expect(page.getByRole('heading',{name:'Test Local Shop'})).toBeVisible();
});
