import Stripe from "stripe"



export async function createStripeCheckout(order){

const lineItems = order.items.map(item => ({

price_data:{

currency:"usd",

product_data:{
name:item.name
},

unit_amount: parseInt(item.price.replace("$","")) * 100

},

quantity:1

}))

const session = await stripe.checkout.sessions.create({

payment_method_types:["card"],

line_items: lineItems,

mode:"payment",

success_url:`https://matter-audry-overartificial.ngrok-free.dev/success?orderId=${order.id}`,

cancel_url:`https://matter-audry-overartificial.ngrok-free.dev`

})

return session

}