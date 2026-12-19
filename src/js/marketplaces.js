/* Marketplace connectors: PLACEHOLDERS.
 * Nothing here calls Daraz or Hamro Bazar yet. Each connector has the same three functions
 * so the Marketplaces page can call them once they are filled in.
 *
 * Do the real calls on a SERVER (for example your server.js), not in the browser:
 * app secrets must stay private, requests have to be signed, and these sites do not allow
 * direct browser calls. The browser would call your own endpoint, e.g. POST /api/marketplaces/daraz/sync.
 */
/* AI Used */
(function(){
  const notLive=(name,what)=>()=>Promise.reject(new Error(
    name+" sync is a placeholder. Nothing was "+what+". Add the server call in js/marketplaces.js to turn it on."));

  window.BunekoMarketplaces={
    daraz:{
      id:"daraz",name:"Daraz",ini:"D",color:"#f85606",
      blurb:"Bring your Daraz Seller Center products into Inventory and orders into Sales.",
      fields:[{k:"shop",label:"Shop name"},{k:"appKey",label:"App key (from Daraz Open Platform)"}],
      note:'This is a placeholder only! Please do not enter your real values!',
      /* TODO (server): call GetOrders, map each order item to a Buneko sale {name, qty, price, cost, date} */
      fetchOrders:notLive("Daraz","fetched"),
      /* TODO (server): call GetProducts, map to Buneko products {name, category, code, quantity, purchase_price, selling_price} */
      fetchProducts:notLive("Daraz","fetched"),
      /* TODO (server): call UpdatePriceQuantity when stock changes in Buneko */
      pushStock:notLive("Daraz","updated")
    },
    hamrobazar:{
      id:"hamrobazar",name:"Hamro Bazar",ini:"HB",color:"#0b5cad",
      blurb:"Hamro Bazar is a classifieds site. Connect it to track the items you list there.",
      fields:[{k:"shop",label:"Store or profile name"},{k:"url",label:"Store or profile link"}],
      note:"This is a placeholder only! Please do not enter your real values!",
      fetchOrders:notLive("Hamro Bazar","fetched"),
      fetchProducts:notLive("Hamro Bazar","fetched"),
      pushStock:notLive("Hamro Bazar","updated")
    }
  };
})();