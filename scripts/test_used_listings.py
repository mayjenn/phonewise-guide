import unittest
from used_listings import listings


class InventoryTest(unittest.TestCase):
    def test_item_price_and_fault_disclosures(self):
        row = '''<tr><td>Google Pixel 8 128GB - Hazel | EXCELLENT |</td>
            <div id="pixelblock" style="display:none;">
            <span id="dc_atc_line_100"><button class="dc-atc-btn">Add to Cart</button></span>
            <a href="/ols_buy_dn.php?_SN=abc"><font color="grey" title="Item in excellent cosmetic condition with just some very minor sign of use.">EXCELLENT</font>
            <span>$120.00</span> <span>($150.00)</span></a> UNLOCKED<br></div></tr>'''
        def parse(html):
            return listings(html, {("Google", "pixel 8", 128): "pixel-8"}, "2026-12-04T08:00:00Z")
        self.assertEqual(parse(row)[0]["price"], 150)
        self.assertFalse(parse(row)[0]["shippingKnown"])
        for changed in (row.replace("of use.", "of use. Damaged screen."),
                        row.replace("dc-atc-btn", "dc-atc-btn dc-iwi"), row.replace("128GB", "256GB"),
                        row.replace("UNLOCKED", "Carrier locked"), row.replace("UNLOCKED", 'UNLOCKED <image src="/images/display_color_issue.gif">')):
            self.assertEqual(parse(changed), [])


if __name__ == "__main__":
    unittest.main()
