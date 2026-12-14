async def run_test(page, output_dir, page_url):
    import re
    try:
        await page.set_viewport_size({"width": 390, "height": 844})
        await page.wait_for_timeout(2500)
        print('URL', page.url)
        home_text = await page.locator('body').inner_text()
        assert 'Navbharat' in home_text
        assert 'New releases' in home_text
        print('PASS: homepage branding and product section loaded')
        cards = page.locator('[data-testid^="product-view-"]')
        count = await cards.count()
        assert count > 0
        print('PASS: visible product cards', count)
        first = cards.first
        await first.scroll_into_view_if_needed()
        await first.click(force=True)
        await page.wait_for_timeout(1800)
        detail_text = await page.locator('body').inner_text()
        assert 'Add to bag' in detail_text or 'Unavailable' in detail_text
        assert 'Book details' in detail_text
        print('PASS: product detail rendered')
        wishlist = page.get_by_label('Toggle wishlist', exact=True)
        await wishlist.scroll_into_view_if_needed()
        await wishlist.click(force=True)
        await page.wait_for_timeout(300)
        print('PASS: wishlist toggle tapped')
        add = page.get_by_text('Add to bag', exact=True)
        if await add.count():
            await add.scroll_into_view_if_needed()
            await add.click(force=True)
            await page.wait_for_timeout(1800)
            msg = await page.locator('body').inner_text()
            assert 'Added to your bag' in msg or 'Could not add' in msg
            print('PASS: add-to-bag flow returned state')
        else:
            print('INFO: first product unavailable; skipped add-to-bag')
        await page.get_by_label('Cart', exact=True).click(force=True)
        await page.wait_for_timeout(1200)
        cart_text = await page.locator('body').inner_text()
        assert 'Your bag' in cart_text
        print('PASS: cart route rendered')
        await page.screenshot(path='/app/test_reports/automation_output/20261113_095409_d734b7ff974e/mobile-flow.jpeg', type="jpeg", quality=40, full_page=False)
    except AssertionError as e:
        print('FINDING:', str(e))
        raise
    except Exception as e:
        print('SCRIPT ERROR:', str(e))
        raise
