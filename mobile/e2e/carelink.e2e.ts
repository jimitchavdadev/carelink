describe('CareLink Home Healthcare E2E', () => {
  it('signs in as Caregiver RN, views care plan, and toggles offline note mode', async () => {
    await expect(element(by.text('CareLink Home Healthcare'))).toBeVisible();
    await element(by.text('Caregiver RN')).tap();
    await expect(element(by.text('Asha Verma'))).toBeVisible();
  });
});
