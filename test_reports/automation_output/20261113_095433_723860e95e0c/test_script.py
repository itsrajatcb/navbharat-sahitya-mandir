async def run_test(page, output_dir, page_url):
    try:
        await page.set_viewport_size({"width":390,"height":844})
        await page.wait_for_timeout(10000)
        cards = page.locator('[data-testid^="product-view-"]')
        count = await cards.count(); assert count > 0
        print('PASS: catalog cards visible', count)
        await cards.first.scroll_into_view_if_needed(); await cards.first.click(force=True)
        await page.wait_for_timeout(7000)
        body = await page.locator('body').inner_text()
        assert 'Book details' in body
        assert ('Add to bag' in body) or ('Unavailable' in body)
        print('PASS: product detail rendered')
        wish = page.get_by_label('Toggle wishlist', exact=True); await wish.scroll_into_view_if_needed(); await wish.click(force=True)
        print('PASS: wishlist toggle tapped')
        add = page.get_by_text('Add to bag', exact=True)
        if await add.count():
            await add.scroll_into_view_if_needed(); await add.click(force=True); await page.wait_for_timeout(7000)
            body = await page.locator('body').inner_text(); assert 'Added to your bag' in body
            print('PASS: Shopify cartCreate/add flow succeeded')
            await page.get_by_label('Cart', exact=True).click(force=True); await page.wait_for_timeout(2500)
            body = await page.locator('body').inner_text(); assert 'Your bag' in body
            assert 'Secure checkout' in body
            print('PASS: cart and secure checkout rendered')
        else:
            print('INFO: selected product unavailable; cart mutation skipped')
    except AssertionError as e:
        print('FINDING:', str(e)); raise
    except Exception as e:
        print('SCRIPT ERROR:', str(e)); raise
