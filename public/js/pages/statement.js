document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-action="print"]');
  if (!trigger) return;

  event.preventDefault();
  window.print();
});
