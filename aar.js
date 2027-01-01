function renderReview(card) {
  card('Доверие команды',state.trust+' %');
  card('Итоги','Отметок за смену · '+state.marks.length);
  card('Кампания','Готовность к следующей смене.');
}
