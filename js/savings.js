/* Grootboek — savings.js
   One savings account, manually kept in sync with the real bank balance,
   sub-divided into user-managed "potjes" (jars) that never have to add up to the total. */
(function () {
  "use strict";

  var JAR_COLORS = ["#4F7A52", "#AD7B21", "#3B6E93", "#A6432D", "#5C4A9C", "#B14C7E", "#3B8B7E", "#8A6A9E"];

  function state() { return Store.get().savings; }

  function setBalance(amount, note) {
    var s = state();
    s.balance = amount;
    s.balanceHistory.unshift({ date: Util.todayISO(), balance: amount, note: note || "" });
    s.balanceHistory = s.balanceHistory.slice(0, 50);
    Store.save();
  }

  function jars() { return state().jars; }

  function addJar(name, amount, goal) {
    var s = state();
    var jar = {
      id: Util.uuid(),
      name: name.trim(),
      amount: amount || 0,
      goal: goal || null,
      color: JAR_COLORS[s.jars.length % JAR_COLORS.length]
    };
    s.jars.push(jar);
    Store.save();
    return jar;
  }

  function updateJar(id, patch) {
    var jar = jars().find(function (j) { return j.id === id; });
    if (!jar) return null;
    Object.assign(jar, patch);
    Store.save();
    return jar;
  }

  function removeJar(id) {
    var s = state();
    s.jars = s.jars.filter(function (j) { return j.id !== id; });
    Store.save();
  }

  function totals() {
    var s = state();
    var allocated = s.jars.reduce(function (sum, j) { return sum + (j.amount || 0); }, 0);
    return { balance: s.balance, allocated: allocated, unallocated: s.balance - allocated };
  }

  window.Savings = {
    state: state,
    setBalance: setBalance,
    jars: jars,
    addJar: addJar,
    updateJar: updateJar,
    removeJar: removeJar,
    totals: totals,
    JAR_COLORS: JAR_COLORS
  };
})();
