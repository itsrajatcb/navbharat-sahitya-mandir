async def run_test(page, output_dir, page_url):
    try:
        await page.set_viewport_size({"width":390,"height":844})
        await page.wait_for_timeout(12000)
        text = await page.locator('body').inner_text()
        print('BODY:', text[:1200])
        if 'New releases' in text:
            print('PASS: Shopify-backed homepage completed')
        elif 'Check the Shopify connection' in text:
            print('FINDING: homepage API error state displayed')
        else:
            print('FINDING: homepage remains loading after 12 seconds')
        error_text = await page.evaluate("""() => Array.from(document.querySelectorAll('.error, [class*='error'], [id*='error']')).map(el => el.textContent).join(', ')""")
        print('ERROR_TEXT:', error_text)
    except Exception as e:
        print('SCRIPT ERROR:', str(e))
        raise
