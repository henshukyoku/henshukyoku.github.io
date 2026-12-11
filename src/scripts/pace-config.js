/** トップページの読み込み表示の設定。Pace本体より先に読み込みます。 */
window.paceOptions = {
  ajax: false, // 重い通信の監視をオフにする
  document: true,
  eventLag: false, // スマホのラグによる遅延を無視する
};
