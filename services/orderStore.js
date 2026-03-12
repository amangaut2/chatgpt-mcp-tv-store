const orders=[]

export function createOrder(data){

const order={
id:"order_"+Date.now(),
items:data.items,
status:"INITIATED"
}

orders.push(order)

return order
}

export function updateOrderStatus(orderId,status){

const order=orders.find(o=>o.id===orderId)

if(order){
order.status=status
}

return order
}

export function getOrder(orderId){
return orders.find(o=>o.id===orderId)
}