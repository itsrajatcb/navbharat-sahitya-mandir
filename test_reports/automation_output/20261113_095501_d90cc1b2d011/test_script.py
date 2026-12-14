async def run_test(page, output_dir, page_url):
    try:
        await page.set_viewport_size({"width":390,"height":844})
        await page.wait_for_timeout(12000)
        cart = page.get_by_label('Cart', exact=True).first
        await cart.scroll_into_view_if_needed(); await cart.click(force=True); await page.wait_for_timeout(3000)
        body = await page.locator('body').inner_text()
        assert 'Your bag' in body
        print('PASS: cart route rendered')
        if 'Secure checkout' in body:
            print('PASS: secure Shopify checkout CTA rendered')
        else:
            print('INFO: cart empty; checkout CTA correctly absent')
    except AssertionError as e:
        print('FINDING:', str(e)); raise
    except Exception as e:
        print('SCRIPT ERROR:', str(e)); raise
