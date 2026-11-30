document.addEventListener('DOMContentLoaded', () => {
    const year = document.querySelector('#year');
    if (year) year.textContent = new Date().getFullYear();

    document.querySelectorAll('.link-card').forEach((card) => {
        card.addEventListener('click', () => card.classList.add('visited'));
    });
});
