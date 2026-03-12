import { createServer } from "node:http"
import { readFileSync } from "node:fs"

import {
registerAppResource,
registerAppTool,
RESOURCE_MIME_TYPE
} from "@modelcontextprotocol/ext-apps/server"

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js"

import { z } from "zod"

import { createOrder, updateOrderStatus, getOrder } from "./services/orderStore.js"
import { createStripeCheckout } from "./services/stripe.js"

const widgetHtml = readFileSync("./public/widget.html","utf8")

/*
TV DATA
*/

const tvs = [

{
id:"tv-1",
name:"Samsung 4K TV",
price:"$500",
image:"https://images.unsplash.com/photo-1593784991095-a205069470b6?auto=format&fit=crop&w=800&q=80"
},

{
id:"tv-2",
name:"LG OLED TV",
price:"$700",
image:"https://images.unsplash.com/photo-1461151304267-38535e780c79?auto=format&fit=crop&w=800&q=80"
},

{
id:"tv-3",
name:"Sony Bravia",
price:"$650",
image:"https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=800&q=80"
}

]

/*
ORDER INPUT
*/

const createOrderInputSchema = {

items:z.array(

z.object({
id:z.string(),
name:z.string(),
price:z.string()
})

)

}

/*
CREATE MCP SERVER
*/

function createTvServer(){

const server = new McpServer({
name:"tv-store",
version:"1.0.0"
})

/*
REGISTER WIDGET
*/

registerAppResource(
server,
"widget",
"ui://widget/widget.html",
{},
async()=>({

contents:[{

uri:"ui://widget/widget.html",
mimeType:RESOURCE_MIME_TYPE,
text:widgetHtml,

_meta:{
ui:{
prefersBorder:true,

csp:{

resourceDomains:[
"https://images.unsplash.com",
"https://js.stripe.com",
"https://checkout.stripe.com"
],

connectDomains:[
"https://matter-audry-overartificial.ngrok-free.dev"
]

}

}
}

}]

})
)

/*
SHOW TVs
*/

registerAppTool(
server,
"recommend_tvs",
{
title:"Show TVs",
description:"List TV products",
inputSchema:{},

_meta:{
ui:{
resourceUri:"ui://widget/widget.html"
}
}
},

async()=>{

return{

structuredContent:{
tvs
}

}

}
)

/*
CREATE ORDER
*/

registerAppTool(
server,
"create_order",
{
title:"Create Order",
description:"Stripe checkout",

inputSchema:createOrderInputSchema,

_meta:{
ui:{visibility:["app"]}
}
},

async({items})=>{

const order = createOrder({items})

const session = await createStripeCheckout(order)

return{

structuredContent:{
order:{
orderId:order.id,
checkoutUrl:session.url
}
}

}

}
)

return server
}

/*
SERVER CONFIG
*/

const port = 8787
const MCP_PATH = "/mcp"

/*
HTTP SERVER
*/

const httpServer = createServer(async(req,res)=>{

if(!req.url) return

const url = new URL(req.url,`http://${req.headers.host}`)

/*
HEALTH
*/

if(req.method==="GET" && url.pathname==="/"){

res.writeHead(200,{
"content-type":"text/plain"
})

res.end("TV MCP Server Running")

return
}

/*
ORDER STATUS
*/

if(req.method==="GET" && url.pathname==="/order-status"){

const orderId = url.searchParams.get("orderId")

const order = getOrder(orderId)

res.writeHead(200,{
"content-type":"application/json",
"Access-Control-Allow-Origin":"*"
})

/* Important Fix */

if(!order){

res.end(JSON.stringify({
status:"PENDING"
}))

return
}

res.end(JSON.stringify(order))

return
}

/*
STRIPE SUCCESS
*/

if(req.method==="GET" && url.pathname==="/success"){

const orderId = url.searchParams.get("orderId")

if(orderId){
updateOrderStatus(orderId,"PAID")
}

res.writeHead(200,{
"content-type":"text/html; charset=utf-8"
})

res.end(`
<html>
<body style="font-family:system-ui;text-align:center;padding:40px">

<h2>Payment Successful 🎉</h2>

<p>You can return to ChatGPT now.</p>

</body>
</html>
`)

return
}

/*
MCP ROUTE
*/

const methods = new Set(["POST","GET","DELETE"])

if(url.pathname===MCP_PATH && methods.has(req.method)){

const server = createTvServer()

const transport = new StreamableHTTPServerTransport({
enableJsonResponse:true
})

res.on("close",()=>{

transport.close()
server.close()

})

await server.connect(transport)
await transport.handleRequest(req,res)

return
}

res.writeHead(404).end()

})

/*
START SERVER
*/

httpServer.listen(port,()=>{

console.log(`Server running http://localhost:${port}${MCP_PATH}`)

})