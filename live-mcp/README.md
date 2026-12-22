# HillPool live mode (real Swiggy data, on your laptop)

This runs the HillPool prototype at http://localhost:5173 and connects it to Swiggy's Food MCP server with **your own Swiggy account**. Restaurants and menus are real. Everything else (pool counter, cutoff, riders, hostel pickup) is still simulated.

**It never orders anything.** The server only allows `get_addresses`, `search_restaurants`, `get_restaurant_menu` and `search_menu`. Cart and order tools are blocked.

## Run it
1. Install Node.js 18 or newer (https://nodejs.org).
2. In a terminal, from this folder:
   ```
   npm install
   npm start
   ```
3. Open http://localhost:5173 and press **Sign in with Swiggy (live)** in the left panel.
4. Log in with your phone number and OTP on Swiggy's page. You come back to the prototype with real restaurants for your saved address. If you have an address saved at IIM Shillong or Umsawli, it picks that one.
5. Type a dish in the search box (for example "momos"), then tap a restaurant to load its real menu.

The right-hand console marks real calls with **LIVE**.

## Notes
- Swiggy lets any developer use `http://localhost` without approval. A hosted site (like the GitHub Pages link) needs Swiggy to approve an application first: https://mcp.swiggy.com/builders/docs/operate/access/
- The sign-in lasts while the server runs. If you restart it, sign in again.
- Swiggy's docs don't say what unit menu prices are in, so prices are shown exactly as returned.
- Field names follow https://mcp.swiggy.com/builders/docs/reference/food/
