"use strict";

// ---------- Data (kept in memory using a JS array) ----------
// Each product looks like: { name: "Apple", price: 1.25 }
// The price is null until the admin sets one.
const products = [];

// ---------- Element references (shared) ----------
const adminSelect = document.getElementById("adminProductSelect");
const checkoutSelect = document.getElementById("checkoutProductSelect");

// ---------- Helpers ----------
function formatMoney(amount) {
  return "$" + amount.toFixed(2);
}

// 4 -> "4", 1.25 -> "1.25" (used in the checkout drop-down)
function formatPrice(amount) {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

function showMessage(element, text, type) {
  element.textContent = text;
  element.className = "message " + type;
}

// Rebuilds both drop-down menus from the products array
function renderProductLists() {
  const previousAdmin = adminSelect.value;
  const previousCheckout = checkoutSelect.value;

  adminSelect.innerHTML = "";
  checkoutSelect.innerHTML = "";

  if (products.length === 0) {
    adminSelect.appendChild(new Option("", ""));
    checkoutSelect.appendChild(new Option("", ""));
    return;
  }

  products.forEach(function (product, index) {
    // Admin menu: just the product names
    adminSelect.appendChild(new Option(product.name, index));

    // Checkout menu: name + price per unit (products without a price can't be sold)
    const hasPrice = product.price !== null;
    const label = hasPrice
      ? product.name + " $" + formatPrice(product.price) + "/unit"
      : product.name + " (no price set)";
    const option = new Option(label, index);
    option.disabled = !hasPrice;
    checkoutSelect.appendChild(option);
  });

  // Keep whatever the user had selected
  if (previousAdmin !== "") adminSelect.value = previousAdmin;
  if (previousCheckout !== "") checkoutSelect.value = previousCheckout;
}

renderProductLists();

// ---------- Admin: add a new product ----------
const newProductInput = document.getElementById("newProductName");
const addProductBtn = document.getElementById("addProductBtn");
const adminMessage = document.getElementById("adminMessage");

function addProduct() {
  const name = newProductInput.value.trim();

  if (name === "") {
    showMessage(adminMessage, "Please enter a product name.", "error");
    return;
  }

  const alreadyExists = products.some(function (p) {
    return p.name.toLowerCase() === name.toLowerCase();
  });
  if (alreadyExists) {
    showMessage(adminMessage, '"' + name + '" already exists.', "error");
    return;
  }

  products.push({ name: name, price: null });
  renderProductLists();
  adminSelect.value = String(products.length - 1);
  newProductInput.value = "";
  showMessage(adminMessage, '"' + name + '" was added. Now set its price.', "success");
}

addProductBtn.addEventListener("click", addProduct);
newProductInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") addProduct();
});

// ---------- Admin: set the price of an existing product ----------
const priceInput = document.getElementById("productPrice");
const setPriceBtn = document.getElementById("setPriceBtn");

function setPrice() {
  if (adminSelect.value === "") {
    showMessage(adminMessage, "Add a product first.", "error");
    return;
  }

  const price = parseFloat(priceInput.value);
  if (isNaN(price) || price <= 0) {
    showMessage(adminMessage, "Please enter a price greater than 0.", "error");
    return;
  }

  const product = products[Number(adminSelect.value)];
  product.price = Math.round(price * 100) / 100;

  renderProductLists();
  priceInput.value = "";
  showMessage(
    adminMessage,
    product.name + " is now " + formatMoney(product.price) + " per unit.",
    "success"
  );
}

setPriceBtn.addEventListener("click", setPrice);

// ---------- Checkout: new transaction + unit buttons ----------
let cart = [];              // each item: { name, price, units }
let selectedUnits = 0;
let transactionActive = false;

const newTransactionBtn = document.getElementById("newTransactionBtn");
const unitButtons = document.querySelectorAll(".unit-btn");
const unitInput = document.getElementById("unitInput");
const addToCartBtn = document.getElementById("addToCartBtn");
const payBtn = document.getElementById("payBtn");
const cartList = document.getElementById("cartList");
const checkoutMessage = document.getElementById("checkoutMessage");
const receiptContent = document.getElementById("receiptContent");

function setCheckoutEnabled(enabled) {
  checkoutSelect.disabled = !enabled;
  addToCartBtn.disabled = !enabled;
  payBtn.disabled = !enabled;
  unitButtons.forEach(function (button) {
    button.disabled = !enabled;
  });
}

function resetUnits() {
  selectedUnits = 0;
  unitInput.value = "";
  unitButtons.forEach(function (button) {
    button.classList.remove("selected");
  });
}

newTransactionBtn.addEventListener("click", function () {
  cart = [];
  cartList.innerHTML = "";
  resetUnits();

  // Remove any previous receipt
  receiptContent.innerHTML = "";

  transactionActive = true;
  setCheckoutEnabled(true);
  showMessage(
    checkoutMessage,
    "New transaction started. Choose a product and a number of units.",
    "success"
  );
});

unitButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    resetUnits();
    selectedUnits = Number(button.dataset.units);
    unitInput.value = selectedUnits;
    button.classList.add("selected");
  });
});

// ---------- Checkout: add to cart ----------
const MAX_UNITS = 9;

function lineTotalCents(item) {
  return Math.round(item.price * 100) * item.units;
}

function formatCents(cents) {
  return (cents / 100).toFixed(2);
}

function renderCart() {
  cartList.innerHTML = "";
  cart.forEach(function (item) {
    const li = document.createElement("li");
    li.textContent =
      item.name + ": " + item.units + " x " + formatMoney(item.price) +
      " = " + formatCents(lineTotalCents(item));
    cartList.appendChild(li);
  });
}

addToCartBtn.addEventListener("click", function () {
  if (!transactionActive) return;

  if (checkoutSelect.value === "") {
    showMessage(checkoutMessage, "Please select a product.", "error");
    return;
  }
  if (selectedUnits === 0) {
    showMessage(checkoutMessage, "Click a number (1-9) to choose the units.", "error");
    return;
  }

  const product = products[Number(checkoutSelect.value)];
  const existing = cart.find(function (item) {
    return item.name === product.name;
  });

  const newUnits = (existing ? existing.units : 0) + selectedUnits;
  if (newUnits > MAX_UNITS) {
    showMessage(
      checkoutMessage,
      "A maximum of " + MAX_UNITS + " units of one product can be purchased.",
      "error"
    );
    return;
  }

  if (existing) {
    existing.units = newUnits;
  } else {
    cart.push({ name: product.name, price: product.price, units: selectedUnits });
  }

  renderCart();
  resetUnits();
  showMessage(checkoutMessage, product.name + " added to the cart.", "success");
});

// ---------- Checkout: pay + receipt ----------
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

payBtn.addEventListener("click", function () {
  if (!transactionActive) return;

  if (cart.length === 0) {
    showMessage(checkoutMessage, "The cart is empty. Add a product before paying.", "error");
    return;
  }

  showReceipt();

  transactionActive = false;
  setCheckoutEnabled(false);
  showMessage(
    checkoutMessage,
    'Payment received. Click "New Transaction" for the next customer.',
    "success"
  );
});

function formatReceiptDate(date) {
  return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

function formatReceiptTime(date) {
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

const TAX_RATE = 0.05; // 5% tax

function showReceipt() {
  const now = new Date();
  let rows = "";
  let subtotalCents = 0;

  cart.forEach(function (item) {
    const lineCents = lineTotalCents(item);
    subtotalCents += lineCents;

    rows +=
      "<tr>" +
      "<td>" + escapeHtml(item.name) + "</td>" +
      "<td>" + item.price.toFixed(2) + "</td>" +
      "<td>" + item.units + "</td>" +
      "<td>" + formatCents(lineCents) + "</td>" +
      "</tr>";
  });

  const taxCents = Math.round(subtotalCents * TAX_RATE);
  const grandTotalCents = subtotalCents + taxCents;

  receiptContent.innerHTML =
    '<table class="receipt-table">' +
    '<tr><td colspan="4" class="receipt-date"><strong>Date: ' + formatReceiptDate(now) + "</strong><br>" +
    "<strong>Time: " + formatReceiptTime(now) + "</strong></td></tr>" +
    "<tr><th>Product</th><th>$/unit</th><th>Unit(s)</th><th>Price</th></tr>" +
    rows +
    '<tr><td colspan="4" class="receipt-total">Sub-total: ' + formatCents(subtotalCents) + "</td></tr>" +
    '<tr><td colspan="4" class="receipt-total">Tax (5%): ' + formatCents(taxCents) + "</td></tr>" +
    '<tr><td colspan="4" class="receipt-total">Grand Total: ' + formatCents(grandTotalCents) + "</td></tr>" +
    "</table>";
}
