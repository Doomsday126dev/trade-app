(function(global){
  const root=global.PogoLocales=global.PogoLocales||{};
  root.ja=Object.freeze({
    ...root.en,
    "order.order":"並べ替え",
    "order.first":"先頭へ",
    "tradeView.title":"トレーナーを比較",
    "tradeView.subtitle":"種族ごとの最高優先度",
    "tradeView.pick":"選択",
    "tradeView.trainers":"トレーナー",
    "tradeView.who":"希望者",
    "tradeView.standard":"通常",
    "tradeView.variants":"{count} 種類",
    "tradeView.search":"検索",
    "tradeView.unchanged":"前回の確認から変更なし",
    "tradeView.demand":"人気のポケモン",
    "tradeView.compare":"並べて比較",
    "tradeView.open":"トレーナーのリストを開く",
    "tradeView.choose":"トレーナーを選択",
    "tradeView.previous":"前のトレーナー",
    "tradeView.next":"次のトレーナー",
    "tradeView.more":"もっと見る",
    "tradeView.retry":"同期を再試行",
    "tradeView.summary":"概要",
    "tradeView.wants":"ほしい",
    "order.hint":"移動するカードを選択してください。",
    "order.target":"移動先を選択してください。",
    "order.undo":"元に戻す",
    "order.save":"順番を保存",
    "order.collapse":"すべて閉じる",
    "order.expand":"すべて開く",
    "order.everyday":"通常交換",
    "order.cards":"カード",
    "order.rows":"リスト",
    "order.special":"特別な交換",
    "order.failed":"順番を確認できません。リストと同期状態を確認してください。",

    "favoritePicker.notVerified":"ログイン連携が必要",
    "favoritePicker.checkFailed":"確認エラー・時間をおいて再試行",
    "favoritePicker.saveFailed":"保存エラー・アプリとデータを確認",
    "favoritePicker.recheckUnverified":"スプレッドシートから取り込んだ古いトレーナープロフィールは、このアプリのログインと連携されていない場合があります。連携後、そのトレーナーを個別に選んでもう一度確認してください。",
    "favoritePicker.results":"確認済み {confirmed} 件・保留中 {pending} 件・未保存 {failed} 件。",
    "loginHelp.title":"ログインのヘルプ",
    "loginHelp.pin":"PINを忘れた場合",
    "loginHelp.pinBody":"コミュニティの管理者にPINの再設定を依頼してください。トレーナープロフィールと交換リストはそのまま残ります。",
    "loginHelp.pending":"承認待ちの場合",
    "loginHelp.pendingBody":"承認後、管理者から初回ログイン用のPINが届きます。申請済みの場合は、再申請する前に管理者に確認してください。",
    "loginHelp.google":"Googleでこのリストにアクセスする場合",
    "loginHelp.googleBody":"このトレーナーに連携したGoogleアカウントを選んでください。新しいトレーナーの作成を求められた場合はキャンセルし、これまでのユーザー名とPINでログインしてください。",
    "loginHelp.details":"技術情報",
    "loginHelp.requestIntro":"承認後、管理者から初回ログイン用の6桁のPINが届きます。",
    "clarify.notice":"バリエーションが未指定のリクエストがあります。",
    "clarify.action":"バリエーションを指定",
    "clarify.dismiss":"閉じる",
    "clarify.help":"任意です。保存済みの希望条件を引き継いで、正確なリクエストを追加します。元のリクエストは残ります。",
    "clarify.pattern":"模様",
    "clarify.style":"スタイル",
    "clarify.year":"年",
    "clarify.unspecified":"未指定のままにする",
    "clarify.add":"正確なリクエストを追加",
    "clarify.check":"保存を確認",
    "clarify.remove":"元のリクエストを削除",
    "clarify.grouped":"まとめられた記録は個別の確認が必要です。自動で統合しません。",
    "clarify.saveFirst":"先に変更を保存してから、バリエーションを指定してください。",
    "clarify.changed":"リクエストが変更されました。続行する前に確認してください。",
    "clarify.collision":"正確なリクエストは既にあります。変更はありません。",
    "clarify.failed":"正確なリクエストを確認できませんでした。元のリクエストは残っています。",
    "clarify.pending":"この端末に保存しました。同期を確認するまで元のリクエストを残してください。",
    "clarify.confirmed":"同期を確認しました。両方を残すか、元のリクエストを削除できます。",

    "feedback.viewUpdated":"表示を更新しました。",
    "accountSync.publishing":"保存済み・共有リストを更新中",
    "accountSync.publishingDetail":"非公開の変更は保存済みです。共有リストを自動更新しています。",
    "accountSync.publicationPending":"保存済み・共有待ち",
    "accountSync.publicationPendingDetail":"非公開の変更は保存済みです。共有リストの更新を待っています。自動で再試行します。今すぐ再試行するにはタップしてください。",
    "prep.today":"今日",
    "prep.request":"件",
    "prep.changes":"前回確認以降 · 全優先度",
    "prep.insights":"今日の希望と変更",
    "prep.added":"追加",
    "prep.removed":"削除",
    "prep.changedCount":"変更",
    "prep.first":"リストを確認済みにすると今後の変更を比較できます。",
    "prep.live":"現在のイベントに一致する希望はありません。",
    "prep.mine":"自分のリスト",
    "prep.total":"合計",
    "prep.high":"高",
    "prep.coverage":"利用可能なリスト",
    "prep.aged":"古い・日付不明",
    "prep.priority":"優先度",
    "prep.quick":"クイックコピー",
    "prep.clear":"ボックス整理",
    "prep.done":"完了にする",
    "prep.undo":"元に戻す",
    "prep.pending":"8秒後に削除",
    "prep.circle":"交換グループ",
    "prep.hint":"優先度を選び、各トレーナーのボタンでコピー。フォルムはGOで確認。整理は全優先度が対象です。",
    "prep.all":"すべて",
    "prep.none":"該当なし",
    "prep.wants":"件",
    "prep.manual":"要確認",
    "prep.refresh":"リストを再読み込みしてください",
    "prep.copied":"コピーしました",
    "prep.failed":"コピーできませんでした",
    "prep.copy":"コピー",
    "prep.changed":"コピー後に更新",
    "prep.loading":"公開リストを確認中…",
    "wantsView.published":"公開 {time}",
    "wantsView.unknown":"公開日時は不明です",
    "workflow.matchCount":"{total} 件中 {shown} 件一致",
    "workflow.noMatches":"この表示に一致するものはありません。",
    "workflow.showAll":"すべての優先度",
    "workflow.clearSearch":"検索をクリア",
    "workflow.savedOutside":"{name}（{section}）はこの表示に含まれません。",
    "workflow.reveal":"表示",
    "admin.canonicalEntries":"希望 {count} 件",
    "admin.legacyEntries":"以前のほしいものリスト: {count}",
    "admin.earlierUpdateUnknown":"以前の更新日時は不明です",
    "admin.legacyUpdated":"以前の更新：{time}",
"who.title":"これを欲しい人は？","who.scope":"トレーナー","who.variant":"希望するバリエーション","who.broad":"すべてのバリエーション","who.broadNote":"種単位の結果です。各バリエーションを確認してください。","who.exact":"公開されたバリエーションと構造化された条件が一致します。メモを確認してください。交換可能性は保証しません。","who.missing":"選択したバリエーションは現在利用できません","who.noMatch":"選択に一致する閲覧可能な希望はありません。","who.search":"この希望を検索","groups.dateUnknown":"公開日時不明","groups.favorites":"すべてのお気に入り","groups.newSince":"前回の確認以降の追加・変更","groups.newTop":"新しい優先度「高」の希望","groups.first":"初回確認","groups.updated":"更新あり · 新規 {count}件 · 新しい優先度「高」の希望 {top}件","groups.unchanged":"変更なし","groups.aged":"古い公開情報","groups.checked":"確認済みにする","groups.checkedAll":"閲覧可能なトレーナーを確認済みにする","groups.historyLocal":"この端末で前回確認済みにした時点との差分です。初回は比較対象がありません。",
    "groups.manage":"グループ管理","groups.memberCount":"トレーナー {count}人","groups.updatedTrainers":"更新 {count}人","groups.review":"トレーナーの更新",
    'groups.title':"グループ",'groups.new':'新しいグループ名','groups.name':'グループ名','groups.create':'グループ作成','groups.open':'グループ','groups.choose':"お気に入りまたはグループを選択",'groups.rename':'名前変更','groups.delete':'グループ削除','groups.confirmDelete':'このグループを削除しますか？お気に入りや希望リストは削除されません。','groups.members':'メンバー','groups.noFavorites':'まずトレーナーをお気に入りに追加してください。','groups.all':"すべての欲しいポケモン",'groups.refresh':'希望を更新','groups.available':'利用可能','groups.stale':'利用不可：情報が古い','groups.loading':'確認中…','groups.unavailable':'利用不可','groups.freshness':"公開日時が古くても公開中の希望を含みます。5分後にアクセスを再確認してください。",'groups.empty':'メンバーはいません。','groups.noWants':'利用可能な希望はありません。','groups.search':'グループの希望を検索','groups.more':'もっと表示','groups.synced':'非公開 · アカウント同期','groups.local':'非公開 · この端末',
    "workflow.listTools":"リストツール",
    "workflow.findInList":"リスト内を検索",
    "workflow.closeFind":"リスト内検索を閉じる",
    "workflow.aboutSearches":"検索について",
    "workflow.searchHelp":"検索はポケモンの種類で候補を探します。正確なフォルムや条件はPokémon GO内で確認してください。",
    "workflow.combineSearches":"検索を組み合わせる",
    "workflow.notIncluded":"{count}件は検索対象外",
    "workflow.omittedHelp":"種類を特定できないため、以下のポケモンはコピーした検索に含まれていません。",
    "workflow.shareSelected":"選択した項目を共有",
    "workflow.priorityNotSet":"優先度未設定",
    "workflow.splitSearch":"分割検索",
    "workflow.select":"選択",
    "workflow.selected":"{count}件選択中",
    "workflow.clear":"選択を解除",
    "workflow.needsPriority":"優先度の設定が必要",
    "workflow.choosePriority":"優先度または特別な条件を選んでください。",
    "workflow.specialRequirement":"特別な条件",
    "workflow.noPriority":"優先度なし · 特別な希望",
    "workflow.priorityHelp":"通常の希望は「高・中・低」から選びます。特別な条件がある希望は、優先度なしで登録できます。",
    "workflow.fullSection":"絞り込みで非表示になった項目も含め、{section}全体の検索をコピーします。",
    "workflow.searchUnavailable":"検索に含められる種類がありません。",
    "workflow.specialTrades":"特別な交換",
    "workflow.shiny":"色違い",
    "workflow.showSection":"{section}をさらに表示",
    "workflow.copySection":"{section}の検索をコピー",
    "workflow.needsPriorityHelp":"これらの古い希望には優先度がありません。項目を編集して分類してください。",
    "workflow.chooseScopes":"組み合わせるセクションを選んでください。",
    "workflow.specialCombination":"特別な希望",
    'wants.title':'欲しいポケモン','wants.search':'Pokémon GO検索','wants.searchScope':'検索範囲','wants.filtered':'絞り込み中の欲しいポケモン','wants.linkScope':'公開リンクには欲しいポケモンの全リストが含まれます。',
    'phase2.scope':'共有範囲','phase2.full':'リスト全体',"phase2.top":"高",'phase2.selected':'選択した項目','phase2.copyText':'テキストをコピー','phase2.selection':'選択','phase2.boardPreset':'ボードの選択を使用','phase2.clearSelection':'選択を解除','phase2.edit':"欲しいポケモンを編集","phase2.topWant":"高",'phase2.legacyTools':'詳細リストツール','phase2.select':'{name}を選択','phase2.chooseSide':'探している・交換に出せるのいずれかを選択してください。','phase2.invalid':'選択した詳細を確認してください。','phase2.changed':'リストが変更されました。項目を開き直してください。','phase2.legacyGender':'この旧形式の項目は性別をバリエーション詳細に保存します。そちらで編集してください。','phase2.collision':'この側には別の登録があります。その項目を編集してください。上書きはしていません。',
    'contextSearch.species':'ポケモンの種類のみの絞り込み',
    'contextSearch.current':'{side}を検索 · {category}（現在の絞り込み）',
    'contextSearch.selection':'選択した項目の検索',
    'contextSearch.warning':"種族のみの絞り込みです。正確な姿や交換可否はPokémon GOで確認してください。安全に博士へ送れることを示す検索ではありません。",
    'contextSearch.empty':'この範囲に項目はありません。',
    'contextSearch.unknown':'不明な項目',
    'contextSearch.unresolved':'種類を検索できません。手動で確認してください。',
    'contextSearch.unresolvedCount':'{count}件は手動で確認してください。',
    'contextSearch.split':'全{count}件の検索文字列を個別に実行してください。それぞれ対応する文字数内に収まります。',
    'contextSearch.copyPart':'検索をコピー {part}/{total}',
    'contextSearch.manual':'手動確認 · {count}件',
    'product.lf':"探している",
    'product.note':"メモ",'product.gender':"性別",
    'product.ft':"交換に出せる",
    'product.intent':"交換の希望",
    'product.more':"その他",
    'product.share':"共有",
    'product.link':"リンク",
    'product.image':"画像",
    'product.text':"テキスト",
    'product.board':"交換ボード画像",
    'product.other':"その他の項目",
    'product.copyFriend':"フレンドコードをコピー",
    'product.emptyOffers':"交換に出せるポケモンはまだ登録されていません。",
    'product.identical':"同一の宣言 {count} 件をまとめて表示しています。元の記録は保持されています。",
    'product.combine':"同一の項目をまとめる",
    'product.review':"異なる登録を確認（{count}）",
    'product.reviewHelp':"これらの項目は内容が異なるため両方を保持しています。変更したい登録だけを編集または削除してください。",
    'product.removeConfirm':"この交換希望から{name}を削除しますか？",
    'product.combineConfirm':"同一の登録だけをまとめますか？ボードの順序と異なる登録は保持されます。キャンセルすると変更されません。",
    'product.combineUnavailable':"統合は行われませんでした。アカウントの同期が完了してから再試行してください。",
    'product.publishing':"公開中…",
    'product.published':"公開済み。コピーできます。",
    'product.publishedCopied':"公開してリンクをコピーしました。",
    'product.publishedCopyFailed':"公開済みです。コピーできませんでした。下の選択済みリンクを使用してください。",
    'product.publishFailed':"公開できませんでした。リストの変更は保持されています。公開を再試行してください。",
    'product.publishCopy':"公開してリンクをコピー",
    'product.linkScope':"公開リンクには「探している」と「交換に出せる」の登録が含まれます。",
    'product.enableEditing':"編集を有効にする",
    'product.editCopyConfirm':"編集可能なコピーを作成しますか？元の登録は保持されます。詳細を変更すると、両方の登録が表示されます。",
    'product.editSyncRequired':"この項目を編集する前にアカウント同期に接続してください。",
    'product.editAmbiguous':"これらの項目は詳細が異なります。別々に保持され、このグループはまだ編集できません。",
    'product.matchingWants':"一致する探している項目",
    'product.classicImage':"クラシック画像",
    'product.imageScope':"クラシック・カード: 選択中の意図とカテゴリ。ボード: 両方の意図。",
    'product.theyOffer':"自分の希望に合う相手の交換登録",
    'product.iOffer':"相手の希望に合う自分の交換登録",
    'product.offerScope':"交換登録の条件が一致しています。交換可能であることを保証するものではありません。",
    'product.offersUnavailable':"この公開リンクには交換に出せる登録は含まれていません。",
    'product.savedScope':"保存したトレーナーの「探している」リストを検索",
    'share.searchUnresolved':"一部の項目を識別できないため、検索文字列を作成できません。",
    'share.searchScope':"マイリストと同じ交換用フィルターを使う図鑑番号検索です。すがたや条件はリストで確認してください。この検索では正確なバリエーションを指定できません。",
    'trainer.discoveryModes':'トレーナー検索セクション','trainer.modeTrainers':'トレーナー','trainer.modeFavorites':'お気に入り','trainer.modePokemon':"これを欲しい人は？",'trainer.favoritesDescription':"保存したトレーナーと非公開グループ。",'trainer.noVisibleMatch':'表示できるトレーナーに一致しませんでした。','trainer.exactMatch':'完全一致','trainer.partialMatches':'表示できる候補：{count}件','trainer.match.exact':'完全一致','trainer.match.prefix':'前方一致','trainer.match.token_prefix':'単語の前方一致','trainer.match.substring':'部分一致','trainer.match.fuzzy':'入力ミスの可能性','trainer.theyHaveMyWants':'相手が持つ欲しいポケモン','trainer.iHaveTheirWants':'自分が持つ相手の欲しいポケモン','trainer.tradeUsefulness':'相互交換の候補',
    'tradeMatch.title':'{trainer} とのリスト比較','tradeMatch.intro':'自分のほしいリストと {trainer} のほしいリストを比較します。条件は完全一致します。','tradeMatch.summary':'ほしいリストの比較','tradeMatch.detailsLabel':'ほしいリスト比較の詳細','tradeMatch.notShared':'リストを利用できません','tradeMatch.unavailableHelp':'比較するには双方の現在のほしいリストが必要です。','tradeMatch.bothWant':'双方がほしい','tradeMatch.onlyIWant':'自分だけがほしい','tradeMatch.onlyTheyWant':'{trainer} だけがほしい','tradeMatch.bothDirection':'あなたと {trainer} が同じ交換希望を登録しています。','tradeMatch.mineDirection':'自分のリストだけにある交換希望です。','tradeMatch.theirsDirection':'{trainer} のリストだけにある交換希望です。','tradeMatch.emptyBoth':'あなたと {trainer} に完全一致する交換希望はありません。','tradeMatch.emptyMine':'自分の交換希望はすべて {trainer} のリストにもあります。','tradeMatch.emptyTheirs':'{trainer} の交換希望はすべて自分のリストにもあります。','tradeMatch.moreCount':'ほか{count}件','tradeMatch.backToList':'公開リスト全体へ','tradeMatch.editMyList':'マイリストを編集','tradeMatch.returnTitle':'{trainer} と比較中','tradeMatch.returnHelp':'編集後に戻るとリスト比較を再計算します。','tradeMatch.returnAction':'比較に戻る',
    'myList.flagsAndDetails':'フラグと詳細','myList.listTools':'リストツール','myList.listActions':'リスト操作',
    'data.loading':'{resource}を読み込んでいます…','data.empty':'{resource}はありません。','data.readError':'{resource}を読み込めませんでした。もう一度お試しください。','data.offline':'オフラインです。端末に保存されたデータは引き続き利用できます。','data.retrying':'再試行しています…','data.permissionDenied':'このコンテンツを表示する権限がありません。','data.signedOut':'セッションが終了しました。もう一度ログインしてください。','data.stale':'最新データを取得できないため、保存済みデータを表示しています。',
    'app.updateRequired':'新しいバージョンがあります。更新して続行してください。','app.reloadAction':'アプリを更新','app.mainSections':'メインセクション','app.install':'インストール','app.installLabel':'アプリをインストール','app.whatsNew':'新着情報','app.theme':'テーマを切り替え','app.openProfile':'プロフィールを開く','app.dismiss':'このセッションでは閉じる',
    'account.title':'アカウント','account.openMenu':'アカウントメニューを開く','account.closeMenu':'アカウントメニューを閉じる','account.signedInAs':'ログイン中','account.settings':'設定','account.signOut':'ログアウト','account.language':'言語','account.languageSettings':'言語設定','account.closeSettings':'設定を閉じる','settings.publicDescription':'この端末に保存する表示言語を選択します。',
    'login.subtitle':'NYC コミュニティ交換リスト','login.disclaimer':'非公式のコミュニティツールです。Niantic、Nintendo、株式会社ポケモンとは関係ありません。','login.username':'トレーナー名','login.usernamePlaceholder':'トレーナー名を入力または選択…','login.usernameSuggestions':'トレーナー名の候補','login.pin':'PIN','login.pinPlaceholder':'6桁のPIN','login.signIn':'ログイン','login.newUserHelp':'初めての方は、まず参加申請をしてください。承認後、管理者から初回用の6桁PINが届きます。','login.existingUserHelp':'承認済みでPINが必要な場合は、管理者に本人確認を保持したPIN再設定を依頼してください。','login.trouble':'ログインでお困りですか？','login.requestAccess':'参加を申請','login.directoryLoading':'承認済みトレーナー名を読み込んでいます…','login.directoryError':'承認済みトレーナー名を読み込めませんでした。','login.directoryRetry':'再試行','login.directoryNoMatch':'一致する承認済みトレーナー名がありません。正確な名前を入力することもできます。','login.directoryUnknown':'このトレーナー名は承認済みログイン一覧にありません。','login.directoryReady':'利用可能','login.directoryPending':'設定中',
    'nav.myList':'マイリスト','nav.findTrainer':'トレーナー検索','nav.events':'イベント','nav.legacyInventory':'旧インベントリ','nav.settings':'設定','nav.admin':'管理','nav.myListShort':'リスト','nav.findTrainerShort':'検索','nav.eventsShort':'イベント','nav.legacyInventoryShort':'持ち物','nav.settingsShort':'設定','nav.adminShort':'管理',
    'trainer.findTitle':'トレーナー検索','trainer.findDescription':'トレーナーを検索して共有リストを開き、交換内容を比較できます。','trainer.findPlaceholder':'トレーナー名を検索','trainer.findAction':'検索','trainer.searchStart':'トレーナー名を入力してください。','trainer.searching':'検索しています…','trainer.noMatch':'一致するトレーナーが見つかりません。','trainer.notPublished':'このトレーナーはまだリストを公開していません。','trainer.sharedUnavailable':'このトレーナーの共有リストは利用できません。','trainer.shareNeedsRepublishing':'この共有リストはトレーナーによる再公開が必要です。','trainer.sharedMalformed':'この共有リストは未対応の形式です。再公開が必要です。','trainer.sharedReadFailed':'共有リストを読み込めませんでした。もう一度お試しください。','trainer.compareAction':'マイリストと比較','trainer.favoriteAdd':'お気に入りに追加','trainer.favoriteRemove':'お気に入りから削除','trainer.favoritesTitle':'お気に入り','trainer.recentTitle':'最近見たトレーナー','trainer.noRecents':'最近見たトレーナーはいません','trainer.noRecentsHelp':'開いたトレーナーがここに表示されます。','trainer.deviceLocalHelp':'お気に入り、履歴、変更履歴はこの端末にのみ保存されます。','trainer.deviceLocalTitle':'非公開のトレーナーツール','trainer.syncComingLater':'端末間同期 — 今後対応予定','trainer.initialHint':'公開トレーナー一覧を検索するか、最近見たトレーナーやお気に入りを開いてください。','trainer.favoriteAdded':'この端末のお気に入りに追加しました。','trainer.favoriteRemoved':'この端末のお気に入りから削除しました。','trainer.listUnavailable':'リストを利用できません','trainer.openAction':'トレーナーを開く','trainer.openTrainerNamed':'{trainer}を開く','trainer.suggestionsLabel':'トレーナー候補','trainer.unreadChanges':'共有リストに未読の変更があります。',
    'strings.ownDescription':'Pokémon GO の検索文字列はマイリストから自動更新されます。','strings.myListHelp':'用途に合う検索を選んで Pokémon GO にコピーできます。コマンドは必要なときだけ表示します。','strings.title':'検索文字列','strings.emptyTitle':'検索文字列はまだありません','strings.emptyHelp':'リストに項目を追加すると、優先度別とキラ図鑑用の文字列が作成されます。','strings.copied':'コピーしました','strings.copySuccess':'検索文字列をコピーしました。','strings.copyFailed':'コピーできませんでした。テキストを手動で選択してください。',
    'share.ownerTitle':'共有リストの更新が必要です','share.ownerPrivateSafe':'非公開リストはそのままです。所有リストの読み込み完了後にのみ再公開してください。','share.ownerRepublishAction':'共有リストを再公開','share.ownerRepublishing':'再公開しています…','share.ownerRepublishSuccess':'共有リストを再公開して確認しました。','share.ownerRepublishFailed':'完全なデータを確認できなかったため、共有リストは変更されませんでした。',
    'share.listTitle':'{username} の交換リスト','share.publicTryAgain':'ページを再読み込みするか、しばらくしてからもう一度お試しください。','share.publicRetry':'もう一度試す','share.publicInvalid':'この共有リストのリンクは無効です','share.publicInvalidHelp':'トレーナーに新しい PoGo Trades 共有リンクを依頼してください。','share.publicCta':'自分の Pokémon GO 交換リストを作成して共有できます。','share.publicCtaAction':'交換リストを作成','share.publicLink':'公開共有リンク',
    'share.updated':'更新：{time}','share.updatedNever':'更新日時なし','share.listTab':'{label}（{count}）','share.entryCount.one':'{count}件','share.entryCount.other':'{count}件','share.emptyTitle':'このリストには項目がありません','share.emptyHelp':'上の別のリストタブをお試しください。','share.copy':'コピー','share.copied':'コピーしました','share.viewSearch':'検索を表示','share.hideSearch':'検索を隠す','share.copySuccess':'検索文字列をコピーしました。','share.copyFailed':'検索文字列をコピーできませんでした。','share.copySearchAria':'{label}の検索文字列をコピー','share.luckyDex':'キラ図鑑','share.combinedOptions':'組み合わせ','share.combinedAvailable':'{count}通り','share.allPriorities':'すべての優先度','share.priorityCombination':'{first}＋{second}','share.searchLimitTitle':'Pokémon GO の検索上限は約{limit}文字です','share.searchLimitExceeded':'この文字列は Pokémon GO のおおよその上限（{limit}文字）を超えています（{count}文字）。ゲーム内で切り捨てられる可能性があるため、優先度ごとに分割してください。','share.searchLimitApproaching':'この文字列は Pokémon GO のおおよその上限（{limit}文字）に近づいています（{count}文字）。早めの分割をご検討ください。','share.flagFemale':'メス','share.flagMale':'オス','share.flagLucky':'キラ','share.flagShiny':'色違いのみ','share.flagXxl':'特大','share.flagXxs':'極小',
    'inventory.legacyTitle':'旧インベントリ','inventory.legacyDescription':'以前のコレクションを読み取り専用で保存しています。内容を確認したり、必要なときに書き出したりできます。','inventory.legacyEmpty':'このアカウントには旧インベントリがありません。','inventory.legacyReadOnly':'旧インベントリは読み取り専用です。変更は保存されませんでした。','inventory.exportAction':'CSVを書き出す','inventory.filterPlaceholder':'インベントリを絞り込む…','inventory.sectionTitle':'保存済みインベントリ',
    'events.title':'イベント','events.description':'開催中および今後のPokémon GOイベント。','events.loading':'今後のイベントを読み込んでいます…','events.empty':'しばらくしてからもう一度ご確認ください。','events.error':'イベントを読み込めませんでした。後でもう一度お試しください。','events.groupNow':'開催中','events.groupSoon':'まもなく開始','events.groupLater':'今後','events.filterAll':'すべて','events.filterSpotlight':'スポットライトアワー','events.filterRaids':'レイド','events.filterMax':'マックスバトル','events.filterGbl':'GOバトルリーグ','events.filterResearch':'リサーチ','events.filterGeneral':'一般','events.details':'詳細','events.filtersLabel':'イベントの種類','events.filteredEmpty':'別の種類を選ぶか、フィルターを解除してください。','events.offline':'接続後にもう一度お試しください。','events.emptyTitle':'今後のイベントはありません','events.filteredEmptyTitle':'一致するイベントはありません','events.errorTitle':'イベントを利用できません','events.offlineTitle':'イベントはオフラインです','events.retry':'再試行','events.clearFilters':'フィルターを解除','events.nowBadge':'開催中','events.endsRelative':'終了まで{time}','events.startsRelative':'開始まで{time}','events.startsToday':'今日開始','events.startsTomorrow':'明日開始','events.eventCount':'{count}件','events.openDetailsFor':'{event}の詳細を開く','events.context':'イベント概要','events.calendar':'カレンダー','events.previousMonth':'前の月','events.nextMonth':'次の月','events.calendarDate':'{date}、{status}','events.calendarHasEvents':'イベントあり','events.calendarNoEvents':'イベントなし','events.onDate':'{date}のイベント','events.noneOnDate':'{date}にイベントはありません','events.clearDate':'すべての日付を表示','events.upNext':'次のイベント','events.featuredPokemon':'注目のポケモン','settings.profileGroupTrainer':'トレーナー','settings.profileTrainerName':'トレーナー名','settings.profileGroupPokemonGo':'Pokémon GO','settings.profileGroupAbout':'プロフィール',
    'settings.title':'設定','settings.description':'プロフィール、アプリの状態、表示、セッションを管理します。','settings.profileAction':'プロフィールを編集','settings.healthAction':'アプリの状態','settings.shortcutsAction':'キーボードショートカット','settings.logoutAction':'ログアウト','settings.languageTitle':'言語','settings.languageDescription':'表示言語はこの端末にのみ保存されます。','settings.languageLabel':'表示言語','settings.languageSaved':'言語設定をこの端末に保存しました。','settings.localToolsTitle':'トレーナー設定','settings.localToolsDescription':'お気に入りと履歴はこの端末内だけに保存されます。非公開タグと端末間同期はまだ有効ではありません。','settings.syncComingLater':'端末間同期 — 今後対応予定',
    'security.title':'アカウントとセキュリティ','security.description':'このトレーナープロフィールの権限は、Firebase アカウント ID に紐づいています。','security.methodsLabel':'ログイン方法','security.google':'Google','security.email':'メール','security.discord':'Discord','security.legacyPin':'従来の PIN','security.notLinked':'未連携','security.active':'有効','security.futureUnavailable':'プロバイダー連携はまだ利用できません。','security.emailPlanned':'確認済みメールリンクへの移行は、今後の段階で対応予定です。','security.legacyPinHelp':'現在の本番環境では、この方法でログインします。','security.disabledNotice':'このリリースでは、連携、連携解除、移行の操作は有効になっていません。',
    'security.connectedAccounts':'連携済みアカウント','security.connectedAccountsHelp':'このトレーナーアカウントに連携されているログイン方法です。','security.usernamePin':'トレーナー名と PIN','security.usernamePinHelp':'現在のログイン方法は同じ Firebase アカウントに連携されています。','security.connected':'連携済み','security.notConnected':'未連携','security.connecting':'連携中','security.waitingBrowser':'ブラウザでの操作待ち','security.needsAttention':'確認が必要','security.reauthenticate':'再認証','security.disconnecting':'連携解除中','security.unavailable':'利用不可','security.providerDevelopmentOnly':'プロバイダー設定後の開発環境でのみ利用できます。','security.foundationNotice':'このリリースでは追加のログインプロバイダーは有効になっていません。',
    'myList.listTitle':'マイリスト','myList.filterPlaceholder':'マイリストを絞り込む…','myList.addTitle':'ポケモンを追加','myList.addHelp':'多く追加するときは、優先度とフラグを保持する連続追加を利用できます。','myList.searchPlaceholder':'ポケモンを検索…','myList.priority':'優先度','myList.flags':'フラグ','myList.advanced':'詳細','myList.moreOptions':'その他のオプション','myList.notesPlaceholder':'メモ：メス、オス、コスチューム…','myList.variantDetails':'個体の詳細','myList.variantDetailsPlaceholder':'個体の詳細：メス、オス、コスチューム…','myList.addAction':'追加','myList.importAction':'文字列を読み込む','myList.speedAdd':'連続追加','myList.exportAction':'書き出す','myList.bulkEdit':'一括編集','myList.noMatches':'一致する項目がありません','myList.clearFilter':'すべて表示するには絞り込みを解除してください。','myList.emptyTitle':'まだ何もありません','myList.emptyHelp':'ポケモンを検索し、優先度を選んでこのリストに追加してください。','myList.count':'（{count}件）','myList.filteredCount':'（{total}件中{visible}件）','myList.categories':'マイリストのカテゴリー','myList.categoryTabLabel':'{category}、ポケモン{count}匹','myList.categoryCount':'ポケモン{count}匹','myList.filteredCategoryCount':'{total}匹中{visible}匹','myList.noMatchesInCategory':'{category}に一致する項目はありません','myList.empty.wishlistTitle':'交換ポケモンはまだありません','myList.empty.wishlistHelp':'上からポケモンを追加して交換リストを作成しましょう。','myList.empty.dynamaxTitle':'ダイマックスポケモンはまだありません','myList.empty.dynamaxHelp':'探しているダイマックスポケモンを上から追加できます。','myList.empty.gigantamaxTitle':'キョダイマックスポケモンはまだありません','myList.empty.gigantamaxHelp':'探しているキョダイマックスポケモンを上から追加できます。','myList.empty.othersTitle':'「その他」にポケモンはいません','myList.empty.othersHelp':'ほかのマイリストのカテゴリーは変更されていません。','myList.viewCategory':'{category}を見る（{count}）','myList.viewCategoryLabel':'ポケモンが{count}匹いる{category}を見る',
    'list.wishlist':'交換','list.dynamax':'ダイマックス','list.dynamaxShort':'Dmax','list.gigantamax':'キョダイマックス','list.gigantamaxShort':'Gmax','list.others':'その他','strings.categoryTitle':'{category}の検索文字列','strings.emptyCategoryTitle':'{category}の検索文字列はありません','strings.emptyCategoryHelp':'このカテゴリーにポケモンを追加すると検索文字列が表示されます。','strings.categoryNeedsPriority':'このカテゴリーの項目に優先度または検索用フラグを設定してください。','myList.priorityPokemonCount':'{count}匹','myList.luckyDex':'キラ図鑑','myList.shinyDex':'色違い図鑑','myList.xxlDex':'XXL図鑑','myList.xxsDex':'XXS図鑑','myList.otherPokemon':'その他のポケモン','strings.allPriorities':'すべての優先度','strings.prioritySearch':'優先度「{priority}」の検索文字列','strings.luckyDexSearch':'キラ図鑑の検索文字列','strings.shinyDexSearch':'色違い図鑑の検索文字列','strings.xxlDexSearch':'XXL図鑑の検索文字列','strings.xxsDexSearch':'XXS図鑑の検索文字列','strings.copyScoped':'{label}をコピー','strings.viewString':'検索文字列を表示','strings.hideString':'検索文字列を隠す','strings.tooLongForPokemonGo':'Pokémon GO の上限を超えています','strings.suggestedSplit':'おすすめの分割','strings.suggestedSplitHelp':'すべてのポケモンを漏らさず検索するには、各部分をコピーしてください。','strings.moreCombinations':'その他の組み合わせ','strings.combinedSearch':'優先度を組み合わせた検索','strings.specialSearches':'特別な検索','priority.high':'高','priority.medium':'中','priority.low':'低',
    'status.localOnlyTitle':'端末内モード','status.localOnlyBody':'編集内容はこの端末に安全に保存されています。再ログインすると保留中の変更（{count}件）を同期できます。','status.signBackIn':'再ログイン',
    'trainer.syncTitle':'保存したトレーナーの同期','trainer.syncPreview':'同期する前に、この端末とクラウドに保存されている内容を確認します。','trainer.syncDeviceCount':'この端末','trainer.syncCloudCount':'クラウド','trainer.syncPending':'同期を待っている変更があります。','trainer.syncSuccess':'保存したトレーナーは最新です。','trainer.syncError':'同期を完了できませんでした。端末のコピーは変更されていません。','trainer.syncConflict':'確認が必要な変更があります。','trainer.syncLastSuccess':'前回の同期: {time}','trainer.syncLastSuccessNever':'まだ同期されていません','trainer.syncRemoveCloudKeepLocal':'クラウドのコピーを削除し、この端末には残す','trainer.syncRemoveCloudAndLocal':'クラウドと端末のコピーを削除','trainer.syncState.local-only':'この端末に保存','trainer.syncState.pending-sync':'同期中…','trainer.syncState.synced':'同期済み','trainer.syncState.conflict':'確認が必要','trainer.syncState.sync-error':'同期できませんでした',
    'trainer.syncStatus.localOnlyDetail':'端末間同期はまだ有効ではありません。保存したトレーナーはこの端末に残ります。','trainer.syncStatus.pendingDetail':'この端末の変更を非公開のクラウドコピーに保存しています。','trainer.syncStatus.syncedDetail':'非公開の保存済みトレーナーデータは最新のクラウドコピーと一致しています。','trainer.syncStatus.conflictDetail':'この端末と別の端末で行われた変更の残し方を選びます。','trainer.syncStatus.errorDetail':'端末のコピーは安全です。準備ができたら詳細から再試行できます。',
    'accountSync.saved':'保存済み','accountSync.saving':'保存中…','accountSync.offline':'オフライン · 端末に保存済み','accountSync.conflict':'同期の確認が必要','accountSync.reviewRequired':"以前のコピーを確認（{count}）",'accountSync.error':'同期エラー','accountSync.savedDetail':'非公開のリスト、お気に入り、タグ、特別な交換ボードは最新のクラウドコピーと一致しています。','accountSync.savingDetail':'非公開の変更 {count} 件をアカウントに保存しています。','accountSync.offlineDetail':'変更はこの端末に保存され、オンラインに戻ると再試行されます。','accountSync.conflictDetail':'別の端末の変更を確認する必要があります。端末内のジャーナルは保持されています。','accountSync.reviewRequiredDetail':"現在のアカウントのリストは利用できます。以前のコピーは確認用に保持されています。App & Data で項目を確認してください。",'accountSync.preservedReviewTitle':"以前のコピーを確認",'accountSync.preservedReviewDetail':"現在のリストは利用できます。以前の記録 {count} 件は別に保持されています。選ぶ前に詳細を確認してください。",'accountSync.useSavedAccountCopy':"現在の保存済みリストを使う",'accountSync.preservedReviewPrompt':"現在の保存済みリストを使いますか？以前の記録 {different} 件には差があります。{count} 件は確認済みの記録として残り、適用されません。",'accountSync.preservedReviewSucceeded':'保存済みアカウントコピーを使用しました。以前の変更 {count} 件は確認済みとして保持されています。','accountSync.preservedReviewFailed':'保存済みアカウントコピーを使用できませんでした。保持された変更は破棄されていません。','accountSync.preservedReviewUnavailable':'確認内容が変わったか、まだ準備できていません。変更はありません。','accountSync.errorDetail':'同期は安全に停止しました。端末内のコピーと再試行ジャーナルは保持されています。','accountSync.retryPrompt':'保持されている同期変更を今すぐ再試行しますか？','accountSync.retryFailed':'保持されている変更はまだ再試行できませんでした。','accountSync.retrySavedChange':'保存済みの変更を再試行','accountSync.restartSync':'同期を再起動','accountSync.reviewConflict':'競合を確認','accountSync.retrySavedPrompt':'保持されている変更 {count} 件を今すぐ再試行しますか？各変更は 1 回だけ試行されます。','accountSync.restartPrompt':'この同期セッションを再起動しますか？端末データとジャーナルは保持されます。','accountSync.recoveryRunning':'同期を復旧中…','accountSync.recoveryRunningDetail':'保持されたジャーナルと現在のアカウントコピーを確認しています。','accountSync.recoverySucceeded':'同期が復旧し、最新のアカウントコピーを利用できます。','accountSync.recoveryPending':'安全な正規結果を待っています。端末コピーは保持されています。','accountSync.recoveryFailed':'同期を復旧できませんでした。App & Data で安全な診断を確認してください。','accountSync.noSafeRecovery':'この状態は確認が必要なため、自動復旧できません。','accountSync.diagnostic':'コード {code} · カテゴリ {category} · 保留 {pending} · ブロック {blocked} · 競合 {conflicts} · 確認 {review} · ランタイム {runtime} · リスナー {listener} · 投影 {projection} · 復旧 {recovery} · リリース {release}','accountSync.itemState':'項目の状態','accountSync.earlierDeviceAction':'この端末の以前の操作','accountSync.currentSavedItem':'現在保存されている項目','accountSync.savedOnlyConflictHelp':'この端末の以前の操作は安全に再実行できません。現在保存されている項目を使用するか、あとで確認してください。',
    'trainer.syncConflict.unavailable':'同期の詳細は利用できません。','trainer.syncConflict.tagRename.title':'2つのタグ名を確認してください','trainer.syncConflict.tagRename.local':'この端末で非公開タグ名が変更されました。','trainer.syncConflict.tagRename.remote':'別の端末で同じ非公開タグに別の名前が付けられました。','trainer.syncConflict.tagRename.preserve':'一方を別の非公開タグとして残し、両方の名前を保持できます。','trainer.syncConflict.tagRename.discard':'一方を選ぶと、確認後にもう一方の名前は破棄されます。','trainer.syncConflict.favorite.title':'このお気に入りは別の端末で変更されました','trainer.syncConflict.favorite.local':'この端末がお気に入りを変更しようとしました。','trainer.syncConflict.favorite.remote':'先にクラウドの最新コピーが変更されました。','trainer.syncConflict.favorite.preserve':'最新のコピーを残し、必要なら端末の変更をもう一度試します。','trainer.syncConflict.favorite.discard':'最新のコピーを残すと、古い端末の変更は適用されません。','trainer.syncConflict.offline.title':'オフライン編集と新しい変更が競合しています','trainer.syncConflict.offline.local':'この端末はオフライン中に変更しました。','trainer.syncConflict.offline.remote':'別の端末がより新しい変更を保存しました。','trainer.syncConflict.offline.preserve':'両方を残し、どちらかを置き換える前に比較できます。','trainer.syncConflict.offline.discard':'一方を選ぶと、確認後にもう一方は破棄されます。','trainer.syncConflict.version.title':'続ける前にアプリを更新してください','trainer.syncConflict.version.local':'このアプリでは最新の保存形式を安全に読み込めません。','trainer.syncConflict.version.remote':'クラウドコピーは新しいアプリで保存されました。','trainer.syncConflict.version.preserve':'更新しても両方のコピーは変更されません。','trainer.syncConflict.version.discard':'更新によってデータは破棄されません。',
    'trainer.syncChoice.keep-both':'両方のコピーを残す','trainer.syncChoice.use-device':'この端末のコピーを使う','trainer.syncChoice.use-cloud':'クラウドのコピーを使う','trainer.syncChoice.keep-current':'最新のコピーを残す','trainer.syncChoice.try-again':'端末の変更を再試行','trainer.syncChoice.refresh':'アプリを更新',
    'trainer.syncMigration.title':'この端末に保存したトレーナーを確認','trainer.syncMigration.reviewDevice':'この端末に保存された非公開トレーナーデータを確認します。','trainer.syncMigration.deviceCounts':'この端末のお気に入り、タグ、最近見たトレーナー、履歴の件数を確認します。','trainer.syncMigration.cloudCounts':'提供されたクラウドの件数を確認します。','trainer.syncMigration.summary':'自動で統合できる内容と確認が必要な内容を確認します。','trainer.syncMigration.nothingDeleted':'初回同期ではこの端末から何も削除されません。','trainer.syncMigration.confirmTitle':'プレビュー完了後にのみ確認してください。','trainer.syncMigration.unavailable':'初回同期はまだ利用できません。','trainer.syncCount.favorites':'お気に入り','trainer.syncCount.tags':'タグ','trainer.syncCount.recents':'最近見たトレーナー','trainer.syncCount.history':'履歴',
    'trainer.syncDelete.title':'削除する内容を選択','trainer.syncDelete.cloud-only.title':'クラウドコピーのみ削除','trainer.syncDelete.cloud-only.consequence':'非公開のクラウドコピーを削除し、この端末のコピーは残します。','trainer.syncDelete.cloud-and-device.title':'クラウドと端末のコピーを削除','trainer.syncDelete.cloud-and-device.consequence':'別の確認後に両方のコピーを削除します。','trainer.syncDelete.device-only.title':'この端末だけに残す','trainer.syncDelete.device-only.consequence':'クラウド同期を停止し、この端末のコピーを非公開で残します。','trainer.syncDelete.unavailable':'クラウド削除はまだ利用できません。',
    'common.cancel':'キャンセル','common.save':'保存','organizer.title':"グループを整理",'organizer.localOnly':"非公開のお気に入りとグループ。",'organizer.savedOnDevice':'この端末に保存','organizer.close':'整理画面を閉じる','organizer.favoriteTrainer':'お気に入りのトレーナー','organizer.tags':"グループ",'organizer.tagsHelp':"このトレーナーに付ける非公開グループを選べます。",'organizer.manageTags':"グループを管理",'organizer.manageTagsHelp':"グループ名は非公開で、トレーナーデータを変更しません。",'organizer.addTagPlaceholder':"新しいグループ",'organizer.addTag':"グループを追加",'organizer.organize':"グループを整理",'organizer.searchFavorites':"お気に入りまたはグループを検索",'organizer.clearFilters':'フィルターを解除','organizer.filterTags':"選択したすべてのグループでお気に入りを絞り込む",'organizer.noFavorites':'お気に入りはまだありません','organizer.noFavoritesHelp':'よく交換するトレーナーを保存できます。','organizer.noMatches':'条件に一致するお気に入りはありません','organizer.noMatchesHelp':'フィルターを解除するか、別の語句で検索してください。','organizer.noTags':"非公開グループはまだありません。",'organizer.savedLocal':"変更を保存しました。",'organizer.tagCreated':"非公開グループを作成しました。",'organizer.tagRenamed':"非公開グループ名を変更しました。",'organizer.tagDeleted':"非公開グループを削除しました。",'organizer.deleteConfirm':"非公開グループ「{tag}」をすべてのお気に入りから削除しますか？",'organizer.tagName':"グループ名: {tag}",'organizer.renameTagNamed':"グループ「{tag}」の名前を変更",'organizer.deleteTagNamed':"グループ「{tag}」を削除",'organizer.tag-empty':"グループ名を入力してください。",'organizer.tag-too-long':"グループ名は40文字以内にしてください。",'organizer.tag-limit':"グループの上限（24件）に達しました。",'organizer.tag-duplicate':"同じ名前のグループがすでにあります。",'organizer.tag-missing':"そのグループは利用できません。",'organizer.favorite-missing':'そのお気に入りは利用できません。','organizer.saveFailed':"変更を保存できませんでした。",'settings.localToolsDescription':'お気に入り、最近見たトレーナー、非公開タグはこの端末にのみ保存されます。端末間同期はまだ有効ではありません。',
    'setup.title':'Firebase に接続','setup.subtitle':'初回のみの設定です。所要時間は約5分です。','setup.disclaimer':'非公式のコミュニティツールです。Niantic、Nintendo、The Pokémon Company とは提携・承認・後援関係にありません。','setup.step1Label':'手順 1','setup.step1':'新しいプロジェクトを作成します。','setup.step2Label':'手順 2','setup.step2':'Build で Realtime Database をテストモードで作成します。','setup.step3Label':'手順 3','setup.step3':'Authentication で Email/Password のログイン方法を有効にします。','setup.step4Label':'手順 4','setup.step4':'Realtime Database の URL を貼り付けます：','setup.databaseUrl':'Realtime Database の URL','setup.connect':'接続 →','setup.skip':'スキップして端末内ストレージのみを使用',
    'request.back':'← ログインに戻る','request.title':'アクセスを申請','request.subtitle':'管理者が申請内容を確認します。','request.trainerName':'Pokémon GO のトレーナー名','request.trainerPlaceholder':'正確なトレーナー名','request.note':'管理者へのメモ','request.notePlaceholder':'例：所属する地域グループ','request.send':'申請を送信 →','request.sent':'申請を送信しました','request.sentHelp':'管理者が確認し、初回用の専用 PIN をお知らせします。',
    'common.optional':'（任意）','common.all':'すべて','common.any':'指定なし','common.selectAll':'すべて選択','common.clear':'クリア','common.close':'閉じる','common.undo':'元に戻す','common.delete':'削除','common.done':'完了','common.gotIt':'了解','common.back':'← 戻る','common.next':'次へ →','common.skipToContent':'メインコンテンツへ移動',
    'browse.searchPlaceholder':'ポケモン名、図鑑番号、トレーナーを検索…','browse.priority':'優先度：','browse.luckyFilter':'キラのフラグがある項目を表示','browse.shinyFilter':'色違いのフラグがある項目を表示','browse.xxlFilter':'XXL のフラグがある項目を表示','browse.xxsFilter':'XXS のフラグがある項目を表示','browse.activity':'更新：','browse.list':'リスト：',
    'myList.voiceInput':'音声入力','myList.speakToSearch':'話して検索','myList.suggestionsLabel':'ポケモンの候補','myList.notes':'メモ','myList.speedAddHint':'連続追加が有効です。追加後も優先度とフラグが保持されます。','myList.filterLabel':'マイリストを絞り込む','bulk.actions':'一括操作',
    'export.classicImage':'クラシック画像（明るいテーマ）','export.darkImage':'ダークカード画像','export.specialBoard':'特別な交換ボード（LF/FT）','export.markdown':'Markdown（Discord/Reddit）','export.csv':'CSV スプレッドシート','export.copyShareLink':'共有リンクをコピー',
    'inventory.filterLabel':'在庫を絞り込む','inventory.myInventory':'自分の在庫','inventory.bulkActions':'在庫の一括操作','inventory.communitySearchPlaceholder':'ポケモンまたはトレーナーを検索…','inventory.communitySearchLabel':'コミュニティ在庫を検索',
    'admin.exportBackup':'バックアップを書き出す','admin.restoreBackup':'バックアップを復元','admin.pendingRequests':'保留中の申請','admin.addMember':'メンバーを追加','admin.pinPlaceholder':'PIN を自動生成または入力','admin.allMembers':'全メンバー','admin.trainer':'トレーナー','admin.activity':'アクティビティ','admin.listed':'掲載','admin.role':'役割','admin.resetPin':'PIN をリセット','admin.forTrainer':'対象：','admin.resetAction':'リセット',
    'safeTransfer.title':'選択範囲の転送確認検索','safeTransfer.intro':'明示的に選択したトレーナーの完全な共有希望だけを使用します。転送前に Pokémon GO ですべての一致を確認してください。','safeTransfer.partners':'対象にするトレーナー','safeTransfer.saveDefault':'既定として保存','safeTransfer.saveDefaultHelp':'次回もこの選択を使用','safeTransfer.safetyFilters':'転送禁止の安全フィルターを追加','safeTransfer.placeholder':'範囲を限定した検索を作成するには、トレーナーを1人以上選択してください。','safeTransfer.outputLabel':'選択範囲の転送確認検索','safeTransfer.copy':'範囲限定検索をコピー',
    'profile.title':'プロフィール','profile.avatar':'アバターのポケモン（任意）','profile.avatarPlaceholder':'ポケモンを検索または選択…','profile.friendCode':'フレンドコード','profile.updateFriendCode':'フレンドコードを更新','profile.bio':'自己紹介','profile.bioVisibility':'（任意・他のトレーナーに表示）','profile.bioPlaceholder':'例：活動地域や交換の希望','profile.discordHandle':'Discord ハンドル','profile.discordIdHelp':'（任意・他の人がDMを開けます）','profile.discordHowTo':'確認方法 ▾','profile.discordInstructions':'Discord のユーザー設定にある詳細設定で開発者モードを有効にします。次に自分のプロフィールで「ユーザーIDをコピー」を選び、数字のIDをここに貼り付けます。','profile.wallpaper':'壁紙','profile.wallpaperPrivate':'（自分だけに表示）','profile.newPin':'新しい PIN','profile.newPinPlaceholder':'新しい6桁の PIN','profile.confirmPin':'PIN を確認','profile.confirmPinPlaceholder':'もう一度入力',
    'whatsNew.title':'新着情報','health.title':'ログイン状態の確認','health.description':'ログインできない端末で使用します。アプリのビルド、Firebase への接続、ユーザーアクセス、このブラウザーの Service Worker キャッシュを確認します。','health.clearCache':'アプリのファイルを修復して再読み込み','health.copyReport':'レポートをコピー','health.recheck':'再確認',
    'import.title':"図鑑番号をインポート",'import.description':"番号をカンマで区切って入力（例：25,133）。英語の条件も使用可：25&shiny。除外・範囲・CP条件・ゲームの完全な検索式には非対応です。プレビューで姿を選んでください。",'import.placeholder':"25,133 または 25&shiny",'import.priority':'追加時の優先度：','import.preview':'プレビュー →','import.action':'読み込む',
    'share.readOnlyBanner':'閲覧専用の共有交換リストです。このリンクを知っている人は閲覧できます。','share.backToApp':'← アプリに戻る',
    'shortcuts.title':'キーボードショートカット','shortcuts.navigation':'移動','shortcuts.findTrainer':'トレーナー検索を開く','shortcuts.myList':'マイリストを開く','shortcuts.searchStrings':'マイリストの検索文字列を開く','shortcuts.inventory':'旧在庫を開く','shortcuts.events':'イベントを開く','shortcuts.actions':'操作','shortcuts.focusAdd':'ポケモン追加欄へ移動','shortcuts.focusSearch':'現在の画面の検索欄へ移動','shortcuts.showHelp':'この一覧を表示','shortcuts.closeDialog':'開いているダイアログを閉じる','shortcuts.rowEditing':'行の編集','shortcuts.click':'クリック','shortcuts.editQuantity':'新しい数量を直接入力','shortcuts.commit':'Enter で保存、Esc でキャンセル','shortcuts.typingDisabled':'入力欄への入力中はショートカットが無効になります。','tour.skip':'ツアーをスキップ',
    'validation.pinSixDigits':'PIN は6桁の数字で入力してください。','admin.usernameExists':'そのトレーナー名はすでに登録されています。','admin.memberAdded':'{trainer} を追加しました。初回 PIN：{pin}','admin.memberAddFailed':'メンバーを追加できませんでした。アクセス権を確認して再試行してください。','admin.ownerResetOnly':'管理者の PIN をリセットできるのはオーナーだけです。','admin.pinResetSuccess':'{trainer} の PIN をリセットしました。','admin.pinResetFailed':'PIN をリセットできませんでした。アクセス権を確認して再試行してください。','request.nameRequired':'トレーナー名を入力してください。','request.nameTooShort':'トレーナー名は2文字以上で入力してください。','request.invalidCharacters':'改行や制御文字を削除してください。','request.nameRegistered':'そのトレーナー名はすでに登録されています。','request.alreadyPending':'そのトレーナー名の申請はすでに保留中です。','request.sendFailed':'申請を送信できませんでした。もう一度お試しください。','admin.enrollInto':'参加先','admin.repair':'修復','admin.approvedNoLogin':'承認済み・ログイン未作成','admin.noNote':'メモなし','admin.createLogin':'ログインを作成','admin.approve':'承認','admin.deny':'却下','admin.loginCreateFailed':'ログインを作成できませんでした。アクセス権を確認して再試行してください。','admin.approvedTrainer':'{trainer} を承認しました','admin.loginCopiedHelp':'ログイン情報をコピーしました。トレーナーへ非公開で送ってください。','admin.loginSendHelp':'この初回ログイン情報をトレーナーへ非公開で送ってください。','admin.changePinHelp':'初回ログイン後に PIN を変更するよう案内してください。','admin.copyAgain':'もう一度コピー','admin.copyLogin':'ログイン情報をコピー','admin.approvedCopied':'{trainer} を承認し、ログイン情報をコピーしました。','admin.approved':'{trainer} を承認しました。','admin.loginCopied':'{trainer} のログイン情報をコピーしました。','admin.loginCopyFailed':'ログイン情報を自動でコピーできませんでした。','admin.requestDenied':'申請を却下しました。','profile.addFriendCode':'フレンドコードを追加','profile.notSet':'未設定','profile.friendCodeInvalid':'フレンドコードは12桁の数字で入力してください。','profile.discordIdInvalid':'Discord の完全な数字のユーザーIDを入力してください。','profile.pinMismatch':'PIN が一致しません。','profile.reauthenticate':'PIN を変更する前に、一度ログアウトして再ログインしてください。','profile.pinUpdateFailed':'PIN は変更されませんでした。再ログイン後にお試しください。','profile.saved':'プロフィールを保存しました。','admin.missingAuthUid':'Auth UID なし','admin.missingEmail':'メールなし','admin.directoryNotReady':'ディレクトリ未準備','admin.repairLogin':'ログインディレクトリと Auth メタデータを修復','admin.repairOrReset':'ログイン情報を修復または初回 PIN をリセット','admin.ownerRepairOnly':'管理者アカウントを修復できるのはオーナーだけです。','admin.loginReady':'ログイン準備完了','admin.needsRepair':'修復が必要','admin.owner':'オーナー','admin.demote':'管理者を解除','admin.member':'メンバー'
    ,'import.required':'先に検索文字列を貼り付けてください。','import.noMatches':'一致するポケモンが見つかりません。文字列に図鑑番号が含まれているか確認してください。','import.regionalWarning':'地域フィルター（{filters}）は読み込み時の補助としてのみ解釈されます。複数ポケモンの書き出しは Pokémon GO との互換性のため番号形式を維持します。','import.filterWarning':'追加の & フィルターは読み込み時だけ解釈されます。アプリが作る複数ポケモン検索は番号形式を維持します。','import.skipped':'このリストにない図鑑番号が{count}件あります：{numbers}','import.warning':'注意','import.alreadyListed':'登録済み','import.selectAllCount':'すべて選択（{count}件）','import.summary':'{found}件のポケモンが見つかりました。{selected}件を優先度「{priority}」で追加します。','import.actionCount':'{count}件を読み込む','import.selectedSummary':'{selected}件を優先度「{priority}」で追加します。','import.nothingSelected':'何も選択されていません。','import.completed':'{count}件を優先度「{priority}」で読み込みました。','export.priorityRequired':'書き出す前に、高・中・低いずれかの優先度で項目を追加してください。','export.buildingImage':'画像を作成中…','export.cancelled':'画像の書き出しをキャンセルしました。','export.imageReady':'画像を保存または共有できます。','export.imageSaved':'画像を書き出しました。','export.imageTooLarge':'リストが大きすぎて1枚の画像にできません。範囲を絞るか、全リストをテキストで共有してください。','export.imageBackgroundUnavailable':'背景を読み込めませんでした。背景の設定を確認するか、全リストをテキストで共有してください。','export.failed':'画像を書き出せませんでした。もう一度お試しください。','export.markdownCopied':'Markdown をクリップボードにコピーしました。','export.entriesRequired':'書き出す前に項目を追加してください。','export.csvDownloaded':'CSV をダウンロードしました。','export.shareCopyFailed':'共有リンクをコピーできませんでした。もう一度試すか、アドレスバーからコピーしてください。','export.shareCopiedUpdating':'共有リンクをコピーしました。公開スナップショットを更新中…','export.shareCopiedPublishFailed':'リンクはコピーしましたが、公開スナップショットを更新できませんでした。マイリストから再公開してください。'
    ,'status.details':"保存状態と復旧操作",'status.pendingChanges':'未保存の変更があります','bulk.noneSelected':'0件選択','bulk.setPriority':'優先度を設定…','bulk.clearPriority':'優先度を解除','bulk.high':'H – 高','bulk.medium':'M – 中','bulk.low':'L – 低','bulk.toggleLucky':'キラを切り替え','bulk.toggleShiny':'色違いを切り替え','bulk.toggleXxl':'XXL を切り替え','bulk.toggleXxs':'XXS を切り替え','bulk.selected':'{count}件選択','bulk.updated':'{count}件を更新しました。','bulk.selectFirst':'先に項目を選択してください。','bulk.flagAdded':'{count}件に {flag} を追加しました。','bulk.flagRemoved':'{count}件から {flag} を外しました。','bulk.deleteConfirm':'{count}件を削除しますか？この一括削除は元に戻せません。','bulk.entries':'{count}件','myList.lucky':'キラ','myList.shiny':'色違い','myList.luckyHelp':'キラ項目は専用のキラ図鑑検索文字列に含まれます。','myList.shinyHelp':'この項目を色違い限定として登録します。','myList.xxlHelp':'XXL 項目は専用の検索文字列に含まれます。','myList.xxsHelp':'XXS 項目は専用の検索文字列に含まれます。','safeTransfer.safetyFiltersHelp':'種類フィルターの前に、お気に入り、特別な状態、高CPのポケモンを保護します。','safeTransfer.noTrainers':'欲しいものリストのあるトレーナーがまだいません。','common.you':'自分','safeTransfer.selfExcluded':'自分の欲しいものリストは、自分の転送を保護する必要がないため除外されます。','safeTransfer.toggleTrainer':'{trainer} の選択を切り替え','safeTransfer.nothingToSave':'保存できる選択がまだありません。','safeTransfer.defaultSaved':'既定値を保存しました。次回は{count}人が選択されます。','safeTransfer.selectTrainer':'上からトレーナーを1人以上選択してください。','safeTransfer.summary':'全{total}種中{safe}種が対象です。{trainers}人が希望する{wanted}種を保護します。','safeTransfer.characters':'{count}文字','safeTransfer.limitWarning':'{count}文字あり、Pokémon GO の検索上限付近または上限超過です。カンマ位置で分割するか、対象トレーナーを絞ってください。','safeTransfer.nearLimit':'{count}文字あり、Pokémon GO の検索上限に近づいています。','safeTransfer.nothingToCopy':'コピーする前にトレーナーを1人以上選択してください。','safeTransfer.copied':'{count}文字の検索文字列をコピーしました。','safeTransfer.copiedFallback':'検索文字列をコピーしました。','specialBoard.title':'特別な交換ボード','specialBoard.description':'「探している」と「交換できる」の項目を整理します。ボードはプロフィールに保存されます。','specialBoard.lookingFor':'探している（LF）','specialBoard.fromWants':'希望リストから追加','specialBoard.addLookingFor':'LF にポケモンを追加…','specialBoard.bulkWants':'希望リストから複数追加','specialBoard.forTrade':'交換できる（FT）','specialBoard.fromInventory':'在庫から追加','specialBoard.addForTrade':'FT にポケモンを追加…','specialBoard.bulkInventory':'在庫から複数追加','specialBoard.clearHelp':'両方の欄からすべて削除','specialBoard.clear':'ボードを消去','specialBoard.export':'画像として書き出す'
    ,'setup.invalidUrl':'有効な Firebase Realtime Database URL を入力してください。','setup.connected':'Firebase に接続しました。','setup.failed':'Firebase に接続できませんでした。URL とアクセス設定を確認してください。','setup.seeded':'初期データを追加しました。'
    ,'common.noResults':'結果なし','common.showLess':'表示を減らす','common.showMore':'さらに表示','myList.alreadyListed':'すでにリストにあります。','myList.alreadyQueued':'すでにキューにあります。','myList.addQueue':'キューを追加','myList.queueEmpty':'キューは空です。','myList.queueNeedsPriority':'キューを追加する前に、優先度またはフラグを1つ以上選んでください。','myList.nothingNew':'新しく追加するものはありません。','myList.queueAdded':'キューから {count} 匹を追加しました。','myList.removed':'「{name}」を削除しました。','myList.restored':'{name} を元に戻しました。','myList.addOther':'その他を追加','myList.addGigantamax':'キョダイマックスポケモンを追加','myList.addDynamax':'ダイマックスポケモンを追加','myList.speedAddOn':'連続追加をオンにしました。','myList.speedAddOff':'連続追加をオフにしました。','myList.selectPokemon':'リストからポケモンを選んでください。','myList.priorityOrFlagRequired':'優先度、または「キラ」「色違い」「XXL」「XXS」のいずれかを選んでください。','myList.added':'{name} を追加しました。','profile.friendCodeDigitsRemaining':'残り {count} 桁','profile.friendCodeValid':'有効な形式です','browse.noOtherMatches':'一致するその他の項目はありません','browse.noMatches':'一致するポケモンはありません','browse.tryFilters':'検索、アクティビティ、または優先度の条件を変更してください。','strings.noSearchStrings':'検索文字列はまだありません','strings.addEntriesHelp':'「マイリスト」に項目を追加すると検索文字列が作成されます。','strings.listed':'{count} 件掲載','strings.emptyList':'空のリスト','admin.only':'管理者専用です。','backup.downloaded':'バックアップをダウンロードしました。','backup.restoreSyncConsequence':'端末内のアプリデータを置き換え、バックアップ全体の Firebase 同期を試みます','backup.restoreLocalConsequence':'端末内のアプリデータのみを置き換えます','backup.restoreConfirm':'{count} 人分を含むバックアップを復元しますか？\n\n{consequence}。\n\nセキュリティルールにより Firebase ルートの復元が拒否される場合があります。信頼できるバックアップの場合のみ続行してください。','backup.restored':'バックアップを復元しました。','backup.restoredLocal':'端末内に復元しました。Firebase への同期はルールにより拒否されました。','backup.restoreFailed':'バックアップを復元できませんでした。信頼できる有効なバックアップか確認してください。','inventory.mode.any':'条件なし','inventory.mode.mirror':'同種交換のみ','inventory.mode.dontNeedBack':'公平な交換','inventory.mode.giveaway':'譲渡','inventory.bulkModeSet':'{count} 件を「{mode}」に設定しました。','inventory.bulkAdded':'{changed} 件に {amount} を加えました。0 になった {removed} 件は削除されました。','inventory.bulkRemoved':'{changed} 件から {amount} を減らしました。0 になった {removed} 件は削除されました。','inventory.bulkDeleteConfirm':'在庫 {count} 件を削除しますか？元に戻せません。','inventory.bulkDeleted':'{count} 件を削除しました。','inventory.totalPokemon':'合計 {count} 匹','health.reportCopiedHelp':'レポートをコピーしました。サポートチャットに貼り付けてください。','health.reportCopied':'トラブルシューティングレポートをコピーしました。','health.reportCopyFailedHelp':'コピーできませんでした。クリップボードが拒否された場合は、HTTPS の公開アプリで再試行してください。','health.reportCopyFailed':'トラブルシューティングレポートをコピーできませんでした。','health.cacheRepairOffline':'アプリのファイルを修復する前にインターネットに接続してください。','health.cacheRepairFailed':'アプリのファイルを修復できませんでした。保存済みのデータは消去されていません。','health.clearCacheConfirm':'アプリのファイルを再読み込みしますか？リスト、履歴、未同期の編集内容は保持されます。','saveStatus.savingCount':'{count} 件を保存中','saveStatus.saved':'保存済み','saveStatus.saving':'保存中…','saveStatus.offlineCount':'オフライン · {count}','saveStatus.offline':'オフライン','saveStatus.localCount':'端末内 · {count}','saveStatus.localOnly':'端末内のみ','saveStatus.onlineHelp':'保存済みです。変更はコミュニティに反映されています。','saveStatus.syncingHelp':'変更をコミュニティに保存しています…','saveStatus.offlineHelp':'Firebase に接続できません。変更は端末内に保存され、オンラインに戻ると同期されます。','saveStatus.localOnlyHelp':'Firebase Auth セッションの期限が切れました。再ログインするまで変更は端末内に保存されます。','saveStatus.backOnlinePending':'オンラインに戻りました。キュー内の {count} 件をコミュニティに同期しています。','saveStatus.backOnline':'オンラインに戻りました。','specialBoard.pickPokemon':'リストからポケモンを選んでください。','specialBoard.notFound':'ポケモンが見つかりません。','specialBoard.alreadyOnSide':'この側にはすでにあります。既存の行を調整してください。','specialBoard.clearConfirm':'このボードの LF と FT をすべて削除しますか？','specialBoard.emptyExport':'エクスポートする前に項目を1つ以上追加してください。','specialBoard.ready':'特別な交換ボードを保存または共有できます。','specialBoard.exported':'特別な交換ボードを書き出しました。','install.installed':'アプリをインストールしました。','install.unavailable':'このブラウザではインストールできません。','install.installing':'インストール中…'
    ,'admin.communityTitle':'オーナー管理 · コミュニティ基盤','admin.communityDescription':'将来の複数コミュニティ対応に向けた非公開の準備です。オーナープレビューはログインや通常メンバーの動作を変更しません。','admin.communityPreviewHelp':'オーナー専用の端末内プレビューです。Firebase への書き込みや公開コミュニティ選択の変更は行いません。','admin.communityPreview':'プレビューするコミュニティ','admin.communityPreviewScope':'コミュニティ別画面のオーナー専用プレビューです。管理者とメンバーには表示されません。','admin.communityEnablePreview':'オーナープレビューを有効化','admin.communityRefreshDefault':'NYC を更新','admin.communityDefaultPrepared':'NYC 準備済み','admin.communityPrepareDefault':'NYC を準備','admin.communityDefault':'既定のコミュニティ','admin.communityUsernames':'ユーザー名 {count} 件','admin.communityAuthLinked':'Auth 連携済みメンバー {count} 人','admin.communityAdminUids':'オーナー・管理者 UID {count} 件','admin.communityServerReady':'サーバー準備完了','admin.communityNotWritten':'Firebase にはまだ未書き込み','admin.communityNeedsRefresh':'サーバーの更新が必要','admin.communityPrepareAnother':'別のコミュニティを準備','admin.ownerOnly':'オーナー専用です。','admin.communityPrepareAnotherHelp':'メタデータとオーナー所属だけを作成します。ユーザーの切替・登録や現在の NYC 動作の変更は行いません。','admin.communityDisplayName':'表示名','admin.communityOptionalDescription':'説明（任意）','admin.communityPrepare':'コミュニティを準備','admin.communityAssignMembers':'準備済みコミュニティにメンバーを割り当て','admin.communityAssignHelp':'準備済みの NYC 以外のコミュニティで既存ユーザーを追加・削除します。ポケモンデータはコピーしません。','admin.communityPrepareFirst':'先に NYC 以外のコミュニティを準備してください','admin.communityExistingUsername':'既存のユーザー名','admin.communityAddMember':'メンバーを追加','admin.communityRemoveMember':'メンバーを削除','admin.communitySignInRequired':'コミュニティデータを管理する前に Firebase にログインしてください。','admin.communityDefaultPreparedCount':'NYC コミュニティを {count} 人分準備しました。','admin.communityOperationFailed':'コミュニティ操作に失敗しました。アクセス権を確認して再試行してください。','admin.communityPreparedNamed':'{name} をオーナー専用設定用に準備しました。','admin.communityMemberAdded':'{trainer} を {community} に追加しました。','admin.communityMemberRemoved':'{trainer} を {community} から削除しました。','admin.directoryRepaired':'{trainer} のログインディレクトリを修復しました。','admin.directoryRepairFailed':'ログインディレクトリを修復できませんでした。','admin.directoryNoRepairs':'ディレクトリのみの修復は必要ありません。','admin.directoryRepairSummaryFailed':'{ok} 件を修復し、{failed} 件は失敗しました。','admin.directoryRepairSummary':'ログインディレクトリを {ok} 件修復しました。','admin.userMissing':'ユーザーレコードがありません。','admin.accountRepairedCopied':'{trainer} を修復し、新しいログイン情報をコピーしました。','admin.accountRepairFailed':'アカウントを修復できませんでした。','admin.ownerRoleOnly':'管理者権限を変更できるのはオーナーだけです。','admin.cannotChangeOwner':'オーナー権限は変更できません。','admin.roleChanged':'{trainer} は現在 {role} です。','admin.admin':'管理者','admin.ownerCreateAdminsOnly':'管理者を作成できるのはオーナーだけです。','admin.enterUsername':'ユーザー名を入力してください。'
    ,'storage.editsDidNotSync':'{count} 件を同期できませんでした。端末内のコピーは保存されています。「アプリの状態」を開くか再ログインしてください。','storage.localOnlySaved':'変更を端末内に保存しました。コミュニティへ送るには再ログインしてください。','storage.quotaFull':'端末の保存容量がいっぱいのため、オフラインモードを利用できません。オンラインでは使えます。ブラウザデータを消去すると復旧できます。','app.startupError':'アプリを起動できませんでした。一度再読み込みしてください。続く場合はこのメッセージのスクリーンショットを送ってください。','saveStatus.signInFromLogin':'ログイン画面からログインしてください。','saveStatus.userRecordMissing':'ユーザーレコードがありません。アプリを再読み込みしてください。','saveStatus.reconnectPrompt':'{trainer} として再ログインします。\n\n変更は安全です。コミュニティへ送るため PIN を入力してください：','saveStatus.wrongPin':'PIN が正しくありません。変更はこの端末に安全に保存されています。','saveStatus.reconnected':'再接続しました。変更を送信しています。','saveStatus.reconnectFailed':'再接続できませんでした。再読み込みしてお試しください。変更は端末内に保存されています。','saveStatus.onlineDetail':'オンラインです。すべて保存済みで、{count} 件の書き込みを完了中です。','saveStatus.syncingDetail':'{count} 件の変更をコミュニティへ送信中…','saveStatus.offlineDetail':'オフラインです。オンラインに戻ると {count} 件を送信します。','saveStatus.localOnlyDetail':'端末内のみのモードです。再ログインすると、キュー内の {count} 件と今後の変更を送信できます。','saveStatus.unknownDetail':'保存状態：{status}','share.offlineLoadFailed':'Firebase がオフラインのため共有リストを読み込めませんでした。'
    ,'compare.pickAnother':'別のトレーナーを選んでください。','compare.emptySection':'この欄にはポケモンがいません。','myList.noVariants':'バリエーションが見つかりません。','myList.allVariantsListed':'{family} の全 {count} 種はすでにリストにあります。','myList.addAllVariantsTitle':'{family} の全バリエーションを追加','myList.variantsWillAdd':'{count} 種を「{list}」リストに追加します。','myList.alreadyAddedCount':'{count} 種は追加済み','myList.addAsPriority':'追加時の優先度：','myList.addCount':'{count} 件を追加','myList.variantsAdded':'{family} の {count} 種を優先度「{priority}」で追加しました。','myList.allShownListed':'表示中の結果はすべてリストにあります。','myList.addShownTitle':'表示中の結果を追加','myList.shownWillAdd':'表示中の {count} 件を「{list}」リストに追加します。','myList.currentFlags':'現在のフラグ：{flags}','myList.shownAdded':'表示中の {count} 件を優先度「{priority}」で追加しました。','voice.unsupported':'この環境では音声入力を利用できません。デスクトップ版 Chrome または Android をお試しください。','voice.requiresHttps':'音声入力には HTTPS が必要です。','voice.listeningPlaceholder':'聞き取り中…ポケモン名を話してください','voice.listening':'聞き取り中…','voice.heardMatch':'「{heard}」と認識 → {name}','voice.heardNoMatch':'「{heard}」と認識しましたが一致するポケモンがありません。文字で入力してください。','voice.permissionDenied':'マイクの使用が拒否されました。ブラウザ設定で許可してください。','voice.noSpeech':'音声を聞き取れませんでした。もう一度お試しください。','voice.noMicrophone':'マイクが見つかりません。','voice.networkError':'音声認識でネットワークエラーが発生しました。接続を確認してください。','voice.serviceBlocked':'音声サービスがブロックされています。','voice.error':'音声入力エラー：{code}','voice.startFailed':'音声入力を開始できませんでした。'
    ,'account.tools':"ツール",'inventory.readOnlyBadge':"読み取り専用",'guidance.findTitle':"トレーナーを探して比較",'guidance.findBody':"トレーナーの共有リストを開き、お気に入りにするとすぐ戻れます。非公開タグはこの端末だけに保存され、同期はまだ有効ではありません。",'guidance.exploreEvents':"イベントを見る",'guidance.myListTitle':"交換リストを作成",'guidance.myListBody':"ポケモンを追加して優先度を設定し、準備ができたらリストを共有できます。お気に入りと非公開タグはこの端末に保存されます。",'guidance.findTrainer':"トレーナーを探す",'trainer.clearSearch':"検索を消去",'trainer.searchAnother':"別のトレーナーを検索",'trainer.noMatchRecovery':"完全に一致するトレーナーが見つかりません。つづりを確認するか、検索を消去して別のトレーナーをお試しください。",'backup.fileTooLarge':"このバックアップは {size} を超えています。より小さい信頼できる JSON バックアップを選んでください。",'conflict.onDevice':"この端末",'conflict.savedCopy':"保存済みコピー",'conflict.more':"ほか {count} 件",'conflict.title':"変更内容の確認が必要です（{count} 件）",'conflict.help':"選択するまでデータは破棄されません。「この端末を保持」は現在の変更を残し、「保存済みコピーを使用」は置き換えます。「あとで確認」は何も変更しないため、先に両方を手動で保存できます。",'conflict.reviewLater':"あとで確認",'conflict.useSaved':"保存済みコピーを使用",'conflict.keepDevice':"この端末を保持",'events.moreBonuses':"ほか {count} 件"
    ,'settings.searchLanguageLabel':'Pokémon GO の検索言語','settings.searchLanguageFollow':'アプリの言語に合わせる','settings.searchLanguageDescription':'検索コマンドの言語はこの端末にのみ保存され、アプリの言語とは別に選べます。','settings.searchLanguageSaved':'Pokémon GO の検索言語をこの端末に保存しました。','settings.searchLanguageAutomatic':'Pokémon GO の検索コマンドも自動的にこの言語を使います。','settings.searchLanguageOverride':'Pokémon GO の検索言語を別に設定する','settings.searchLanguageOverrideHelp':'Pokémon GO をこのアプリとは別の言語で使う場合のみオンにしてください。','myList.setHighPriority':'{name} の優先度を「高」に設定','myList.setMediumPriority':'{name} の優先度を「中」に設定','myList.setLowPriority':'{name} の優先度を「低」に設定','myList.toggleLuckyFor':'{name} のキラ設定を切り替え','myList.toggleShinyFor':'{name} の色違い設定を切り替え','myList.toggleXxlFor':'{name} の XXL 設定を切り替え','myList.toggleXxsFor':'{name} の XXS 設定を切り替え','myList.openMoreFor':'{name} のその他のオプションを開く','myList.editEntry':'編集','myList.reorderEntry':'{name} の順序を変更'
    ,'settings.sectionsLabel':'設定の項目','settings.sectionProfile':'プロフィール','settings.sectionLanguage':'言語','settings.sectionSecurity':'アカウントとセキュリティ','settings.sectionTools':'ツール','settings.sectionData':'アプリとデータ','settings.backToSections':'設定に戻る','settings.profileSummary':'トレーナー情報と公開プロフィールを管理します。','settings.profileIdentityHelp':'ほかの人に表示されるトレーナー名です。','settings.toolsSummary':'必要なときに使うリストとアプリのツールです。','settings.dataSummary':'お気に入りとタグはこの端末に保存されます。端末間同期はまだ利用できません。','settings.release':'アプリのバージョン {release}','security.description':'このトレーナーアカウントへのログイン方法を管理します。','organizer.addTags':"グループを追加",'organizer.newTag':"新しいグループ",'organizer.newTagAction':"+ 新しいグループ",'organizer.favoriteSaved':'{trainer} をお気に入りに保存しました。','organizer.removeConfirm':"{trainer} をお気に入りから削除しますか？このトレーナーの非公開グループも削除されます。",'organizer.tagSelected':"既存のグループを選択しました。",'organizer.favorite-limit':'この端末のお気に入り上限に達しました。','organizer.editTags':"グループを編集",'organizer.removeFavorite':'お気に入りから削除','organizer.editTagsFor':"{trainer} のグループを編集",'organizer.addTagsFor':"{trainer} にグループを追加",'organizer.moreActionsFor':'{trainer} のその他の操作'
    ,'settings.exportList':'マイリストを書き出す'
    ,"data.ownedReadUnavailable":"一部のアカウントデータを更新できませんでした。確認済みのオフラインキャッシュは引き続き利用できます。","app.name":"PoGo Trades","trainer.restrictedFavorites":"承認済みのトレーナーにのみ表示されます。","trainer.publicHint":"トレーナーに最新の共有リンクを依頼するか、後でもう一度お試しください。","trainer.publicInvalid":"有効なトレーナー名または PoGo Trades の共有リンクを入力してください。","trainer.changesAdded":"{count}件追加","trainer.changesRemoved":"{count}件削除","trainer.changesModified":"{count}件変更","trainer.changesTitle":"前回開いてからの変更","trainer.changePriority":"{name}：優先度を変更","trainer.changeCategory":"{name}：別のリストに移動","trainer.changeDetails":"{name}：公開情報を変更","share.publicationUpdated":"公開共有スナップショットを更新しました。","share.publicationPending":"公開処理中です。確認されるまでアプリを開いたままにしてください。","share.publicationNotReady":"共有リンクをコピーしましたが、完全なアカウントデータを利用できないため公開リストは変更されませんでした。","share.ownerMissing":"現在の共有コピーが見つかりません。","share.ownerProfileOnly":"共有コピーにはプロフィール情報のみが含まれています。","share.ownerMissingMarkers":"共有コピーが完全性マーカー導入前の形式です。","share.ownerIncomplete":"共有コピーが不完全です。","share.ownerUnsupported":"共有コピーは未対応の形式です。","share.ownerReadError":"共有コピーを確認できませんでした。オンラインで再試行してください。","trainer.tagsTitle":"非公開トレーナータグ","trainer.tagsCreate":"タグを作成","trainer.tagsRename":"タグ名を変更","trainer.tagsDelete":"タグを削除","trainer.tagsFilter":"選択したすべてのタグでお気に入りを絞り込む","trainer.tagsSearch":"トレーナーとタグを検索","trainer.tagsAssign":"タグを割り当て","trainer.tagsRemove":"タグを外す","trainer.tagsDialogLabel":"非公開トレーナータグを編集","trainer.tagsFilterLabel":"非公開タグでお気に入りトレーナーを絞り込む","trainer.syncLoading":"トレーナー設定を同期しています…","trainer.syncOffline":"トレーナー設定の同期は接続を待っています。","trainer.syncUnavailable":"トレーナー設定の端末間同期は今後対応予定です。","trainer.migrationReady":"同期前に端末の設定を確認できます。","trainer.migrationVerifying":"同期したトレーナー設定を確認しています…","trainer.migrationFailed":"同期を確認できなかったため、トレーナー設定をこの端末に保持しました。","share.mode.public":"公開","share.mode.approved_viewers":"承認済みの閲覧者","share.mode.private":"非公開","share.approvedViewersTitle":"承認済みの閲覧者","share.approvedViewersGrant":"閲覧を承認","share.approvedViewersRevoke":"閲覧権限を削除","share.approvedViewersEmpty":"承認済みのトレーナーはいません。","share.visibilityPublic":"公開共有リスト","share.visibilityApproved":"承認済みの閲覧者として表示できます","share.visibilityPrivateOwner":"自分だけに表示される非公開共有リスト","share.visibilityRestricted":"この共有リストは閲覧が制限されています。","share.visibilityPrivate":"この共有リストは非公開です。","share.visibilityUnpublished":"このトレーナーは共有リストを公開していません。","share.visibilityIncomplete":"この共有リストは再公開が必要です。","share.visibilityUnsupported":"この共有リストは未対応の形式です。","share.visibilityReadError":"共有リストを読み込めませんでした。","share.visibilityUnavailable":"共有リストを利用できません。","share.visibilityComingLater":"UID ベースの共有範囲は今後対応予定です。","share.anonymous.public":"リンクを知っている人は誰でも共有リストを表示できます。","share.anonymous.approved_viewers":"承認済みでログイン中のトレーナーのみ共有リストを表示できます。","share.anonymous.private":"この共有リストを表示できるのは自分だけです。","locale.en":"English","locale.ja":"日本語","locale.es":"Español","locale.de":"Deutsch","myList.selectEntry":"{name} を選択","myList.dragEntry":"ドラッグして並べ替え","myList.setPriority":"{name} の優先度を「{priority}」に設定","myList.toggleFlag":"{name} の「{flag}」を切り替え","myList.notesFor":"{name} のメモ","myList.remove":"削除","myList.removeEntry":"{name} を削除","myList.confirmRemove":"「{name}」をこのリストから削除しますか？この変更は他のデバイスにも同期されます。","myList.confirmDelete":"「{name}」をこのリストから削除しますか？この項目には「{notes}」という詳細があります。この変更は他のデバイスにも同期されます。","admin.loading":"オーナー向けメンテナンスデータを読み込んでいます…","admin.establishedResetUnavailable":"Established accounts require the identity-preserving secure reset process. The legacy Reset action is disabled.","admin.securityTitle":"Firebase セキュリティ","admin.securityDeployed":"限定読み取りルールをデプロイ済み","admin.securityDeploymentTime":"デプロイ日時","admin.securityCandidateSha":"候補の SHA-256","admin.securityReviewedArtifact":"レビュー済みアーティファクト","admin.securityRollbackReady":"ロールバック準備状況","admin.securityRollbackReadyValue":"確認済みの非公開ロールバック基準を利用できます。","admin.securityRollbackUnavailableValue":"ロールバック基準の確認が必要です。","admin.securityArtifactWarning":"本番ルールは、レビュー済みのリポジトリアーティファクトからのみ管理してください。ブラウザの状態はルールのソースではありません。","admin.securityCopySha":"候補 SHA をコピー","admin.securityCopyPath":"レビュー済みパスをコピー","admin.communityVerificationFailed":"Server did not confirm the community record. Verify the reviewed Firebase rules artifact and retry.","storage.pendingChangesDiscarded":"アカウントの所有者を確認できなかったため、保留中のオフライン変更を破棄しました。","storage.cacheReset":"アカウントの所有者を確認できなかったため、保存済みセッションデータをリセットしました。","storage.sessionOwnershipMismatch":"保存済みセッションが認証済みアカウントと一致しません。ログアウトしてから、もう一度ログインしてください。","storage.offlineRecoveryUnavailable":"このアカウントを安全に再確認するまで、オフライン復旧は利用できません。"
    ,'settings.sectionAppearance':'外観','settings.appearanceSummary':'この端末でのアプリの表示を選びます。','settings.themeLabel':'テーマ','settings.themeSystem':'システム','settings.themeLight':'ライト','settings.themeDark':'ダーク','settings.backgroundLabel':'背景','settings.backgroundSummary':'背景はダークテーマで表示されます。ライトテーマ中も選択内容は保持されます。','settings.backgroundInactive':'背景を確認・変更するにはダークテーマに切り替えてください。','settings.appearanceSaved':'外観を保存しました。','settings.wallpaper.mono':'デフォルト','settings.wallpaper.aurora':'オーロラ','settings.wallpaper.ocean':'オーシャン','settings.wallpaper.forest':'フォレスト','settings.wallpaper.sunset':'サンセット','settings.wallpaper.mist':'ミスト','settings.pinTitle':'PINを変更','settings.pinSummary':'6桁のPINが現在のサインイン方法です。','settings.pinSave':'PINを変更','settings.pinSaved':'PINを変更しました。','settings.currentIdentity':'現在のアカウント','settings.signInOptions':'サインイン方法'
    ,'trainer.viewedJustNow':'たった今閲覧','trainer.viewedMinutes':'{count}分前に閲覧','trainer.viewedHours':'{count}時間前に閲覧','trainer.viewedDays':'{count}日前に閲覧','trainer.viewedWeeks':'{count}週間前に閲覧','trainer.viewedDate':'{date}に閲覧'
    ,'admin.title':'管理','admin.subtitle':'通常の確認と重要な操作を分けて、メンバー、アクセス、メンテナンス、診断を管理します。','admin.sectionsLabel':'管理セクション','admin.overview':'概要','admin.members':'メンバー','admin.accessRoles':'アクセスと権限','admin.maintenance':'メンテナンス','admin.diagnostics':'診断','admin.overviewHelp':'このセッションですでに読み込まれているメンバーデータの概要です。','admin.membersHelp':'アカウント状態、リスト活動、現在の権限を確認します。重要な操作は別のセクションにあります。','admin.accessHelp':'アクセス承認、メンバー追加、権限変更を慎重に行います。','admin.maintenanceHelp':'アカウント修復とバックアップを通常のメンバー確認から分けています。','admin.diagnosticsHelp':'確認済みのセキュリティ情報とオーナー向け診断です。','admin.admins':'管理者','admin.loginReadyAccounts':'ログイン可能','admin.activeLists':'使用中のリスト','admin.listEntries':'{count}件掲載','admin.updated':'更新: {time}','admin.viewed':'閲覧: {time}','admin.never':'記録なし','admin.noMembers':'メンバーはいません。','admin.adminRole':'管理者','admin.removeAdmin':'管理者権限を外す','admin.makeAdmin':'管理者にする','admin.ownerProtected':'オーナー権限は保護されており、ここでは変更できません。','admin.roleHelp':'権限変更にはオーナーの確認が必要です。','admin.repairAccount':'アカウントを修復','admin.secureRepairRequired':'設定済みアカウントでは、本人情報を保持する安全な修復手順を使います。','admin.firstUseResetAvailable':'初回利用アカウントのログイン設定が未完了の場合は、リセットまたは修復できます。','admin.roleChangeConfirm':'{trainer} の権限を「{role}」に変更しますか？管理アクセスが変わります。','admin.loginAuditTitle':'ログイン修復チェック · {count}','admin.loginAuditHelp':'ログイン情報またはログインディレクトリが未完了のメンバーを表示します。','admin.repairDirectoryOnly':'ディレクトリのみ {count}件修復','admin.repairDirectory':'ディレクトリを修復','admin.repairWithPin':'PIN付きで修復','admin.emailMismatch':'メール不一致','admin.missingDirectory':'ログインディレクトリなし','admin.directoryEmailMismatch':'ディレクトリのメール不一致','admin.directoryVersionMismatch':'ディレクトリのバージョン不一致','inventory.archiveTitle':'読み取り専用アーカイブ','inventory.archiveHelp':'既存の在庫データは表示・書き出しできます。在庫の追加と編集は終了しました。'
    ,'admin.repairPrompt':'{trainer} は Firebase Auth との連携がありません。\n\nアカウントを修復して新しいログインを発行するため、6桁の新しい PIN を入力してください。'
    ,'admin.establishedResetUnavailable':'設定済みアカウントでは、本人情報を保持する安全な修復を使用します。従来のリセットは利用できません。'
    ,'organizer.tagAction':"グループ"
    ,'favoriteBrowse.title':"これを欲しい人は？",'favoriteBrowse.disclosureHint':'お気に入りをポケモンで検索','favoriteBrowse.description':'このポケモンを探しているお気に入りを確認できます。','favoriteBrowse.placeholder':'ポケモンを検索…','favoriteBrowse.clear':'ポケモン検索をクリア','favoriteBrowse.suggestionsLabel':'ポケモン候補','favoriteBrowse.loading':'お気に入り {total}件中 {completed}件を確認中…','favoriteBrowse.results.one':'{pokemon} を探しているお気に入りは{count}人です','favoriteBrowse.results.other':'{pokemon} を探しているお気に入りは{count}人です','favoriteBrowse.noFavoritesTitle':'検索できるお気に入りがありません','favoriteBrowse.noFavoritesBody':'トレーナーをお気に入りに追加すると、共有リストを検索できます。','favoriteBrowse.noSharedTitle':'公開リストがありません','favoriteBrowse.noSharedBody':'現在、公開リストがあるお気に入りはいません。','favoriteBrowse.noMatchTitle':'お気に入りに一致なし','favoriteBrowse.noMatchBody':'{pokemon} を探しているお気に入りはいません。','favoriteBrowse.checked':'たった今確認','favoriteBrowse.refresh':'更新','favoriteBrowse.retry':'未確認を再試行','favoriteBrowse.partial':'お気に入り {total}件中 {checked}件の結果です。{failed}件のリストを確認できませんでした。','favoriteBrowse.priority.H':'優先度：高','favoriteBrowse.priority.M':'優先度：中','favoriteBrowse.priority.L':'優先度：低','favoriteBrowse.priority.none':'優先度なし','favoriteBrowse.category.dynamax':'ダイマックス','favoriteBrowse.category.gmax':'キョダイマックス','favoriteBrowse.category.costumes':'その他'
    ,'settings.sectionLegal':'法的情報と謝辞','avatar.choose':'ポケモンを選ぶ','avatar.clear':'アバターを外す','avatar.title':'アバターのポケモンを選ぶ','avatar.search':'ポケモンを検索','avatar.results':'アバター候補','avatar.help':'確認済みの画像を表示します。検索するとさらに候補が表示されます。','myList.reorder':'並べ替え','myList.reorderOn':'並べ替えモードです。同じ優先度の中でドラッグしてください。','myList.reorderOff':'並べ替えモードを終了しました。','myList.reorderWithinPriority':'同じ優先度セクション内でのみ並べ替えできます。','myList.priorityFor':'{name} の優先度','myList.changePriorityFor':'{name} の優先度を {priority} から変更','myList.priorityChanged':'{name} を優先度 {priority} に移動しました。','legal.title':'法的情報と謝辞','legal.unofficial':'PoGo Trades は非公式のファン制作ツールであり、権利者との提携、推奨、スポンサー関係はありません。','legal.rights':'Pokémon、Pokémon GO、キャラクター名、画像および関連商標は、それぞれの権利者に帰属します。','legal.imageUse':'ポケモン画像は、交換・リスト管理画面でポケモン、フォルム、衣装を識別するために機能的に使用しています。','legal.sourcesTitle':'データと素材について','legal.sourcesHelp':'これらの第三者ソースは技術的な画像またはデータを提供します。PoGo Trades のスポンサーや推奨者ではありません。','legal.contactTitle':'権利者向け連絡先','legal.contactHelp':'権利または削除の依頼は、公開プロジェクトのサポート窓口をご利用ください。','legal.contactLink':'サポートを開く','legal.source.pokeapi':'基本・フォルム・地域・性別の画像','legal.source.pokemondb-home':'Pokémon HOME のフォルム・性別画像のフォールバック','legal.source.pokemondb-go':'正確に対応付けた Pokémon GO 衣装画像','legal.source.pokeminers':'Pokémon GO の種族およびアンノーン素材','legal.source.serebii-go':'確認済みの Pokémon GO 衣装画像と最終表示フォールバック','legal.source.pokemon-go-hub-legacy':'互換性のために保持する正確な旧衣装素材','legal.source.weserv':'光学境界の検出と書き出しにのみ使う CORS 画像プロキシ','legal.footer':'非公式ファン制作ツール · 法的情報と謝辞','legal.sourceUse':'PokéAPI は種族・フォルム・スプライトリポジトリの情報を提供します。Pokémon Database は一部の Pokémon HOME と Pokémon GO の表示画像に使用します。','legal.referenceUse':'PokeMiners、Serebii、Pokémon GO Hub、Pokémon GO 公式発表はカタログ情報の調査にのみ使用し、それらの画像は PoGo Trades から配信しません。','legal.backgroundUse':'背景修飾は、その背景に正確に対応する承認済み画像がある場合を除き、ラベルで表示します。'
    ,'admin.communityDiagnosticLegacy':'複数コミュニティ機能は無効です。アプリは従来のグローバルコミュニティ互換モードを維持します。ポケモンリストとインベントリは引き続きユーザー全体で共通です。','admin.communityDiagnosticInterim':'コミュニティ絞り込みは有効です。トレーナー優先の暫定モードではメンバー向けコミュニティ切り替えを非表示にし、オーナープレビューはこのブラウザ内に保持されます。ポケモンリストとインベントリは引き続きユーザー全体で共通です。','admin.communityDiagnosticEnabled':'コミュニティ絞り込みとメンバー向けコミュニティ選択は有効です。ポケモンリストとインベントリは引き続きユーザー全体で共通です。'
    ,'myList.moveUp':'{name} を上へ移動','myList.moveDown':'{name} を下へ移動','myList.movedPosition':'{name} を {count} 件中 {position} 番目に移動しました。'
    ,'request.nameTooLong':'トレーナー名は32文字以内で入力してください。','request.noteTooLong':'メモは280文字以内で入力してください。'
    ,'app.preparing':'トレードリストを準備しています','app.preparingDetail':'この端末とログイン状態を安全に確認しています。確認が完了するまで、アカウントデータは表示されません。'
    ,'common.change':'変更','background.label':'背景','background.none':'背景の指定なし','background.choose':'背景を選ぶ','background.selected':'選択中の背景：{name}','background.badgeLabel':'{name} の背景','background.forPokemon':'{name} の背景','background.search':'背景を検索…','background.filters':'背景フィルター','background.relevant':'関連','background.all':'すべての背景','background.location':'場所','background.special':'特別・イベント','background.recent':'最近','background.choices':'背景の候補','background.noResults':'一致する背景がありません','background.notListed':'{name} の対象として登録されていません','background.showMore':'さらに表示','background.showing':'{total} 件中 {visible} 件を表示','myList.priorityOrFlagRequired':'優先度、背景、または「キラ」「色違い」「XXL」「XXS」のいずれかを選んでください。','myList.queueNeedsPriority':'キューを追加する前に、優先度、背景、またはフラグを1つ以上選んでください。'
    ,'storage.listHydrationRequired':'保存済みリストをサーバーから読み込み中です。編集する前に完了するまでお待ちください。','storage.pendingListQuarantined':'古いリスト全体の保留中の変更は、新しいリストデータを上書きする可能性があるため、保存されましたが同期されませんでした。','trainer.searchError':'トレーナー検索を完了できませんでした。もう一度お試しください。','trainer.retrySearch':'検索を再試行','trainer.viewAllFavorites':'お気に入りをすべて表示'
    ,'accountSync.favoriteTag':'お気に入りタグ','accountSync.changedValue':'変更された値','accountSync.fieldGender':'性別','accountSync.fieldLucky':'キラ','accountSync.fieldXxl':'XXL','accountSync.fieldXxs':'XXS','accountSync.fieldShiny':'色違い','accountSync.fieldOrder':'順序','accountSync.fieldQuantity':'数量','accountSync.fieldNotes':'メモ','accountSync.fieldMirror':'ミラー','accountSync.none':'値なし','accountSync.on':'オン','accountSync.off':'オフ','accountSync.syncedItem':'同期項目','accountSync.noConflicts':'未確認の同期変更はありません。','accountSync.deviceValuesQueued':'この端末の値を新しい変更として保存しています。','accountSync.accountValuesAccepted':'アカウントに保存済みの値を保持しました。'
    ,'organizer.favoriteSyncUnavailable':'{trainer} はアカウントIDを確認できないため、同期するお気に入りにはまだ追加できません。'
    ,'events.calendarLegend':'イベント開始日','trainer.syncHydrating':'同期したお気に入りを読み込み中…','trainer.syncHydratingHelp':'保存済みトレーナーを表示する前に、確認済みのアカウントデータを待っています。','trainer.profileLoading':'トレーナーを開いています…','trainer.profileLoadingHelp':'共有リストを読み込んでいます。','trainer.recent':'最近見た','tradeMatch.searchString':'{section} の検索文字列','sprite.artUnavailable':'{name} の画像はまだ利用できません'
    ,'login.or':'または','login.continueGoogle':'Google で続行','security.connect':'接続','security.disconnect':'接続解除','security.retry':'再試行','security.googleConnected':'このトレーナーアカウントに接続済みです。','security.googleAlreadyConnected':'接続済み','security.googleAvailable':'同じトレーナーアカウントへの別のアクセス方法として Google を追加します。','security.googleCollision':'別のアカウントに接続済みです','security.googleCollisionHelp':'この Google 認証情報は別のアカウントに接続されています。どちらのアカウントも変更されませんでした。','security.googlePopupBlocked':'ポップアップがブロックされました','security.googlePopupBlockedHelp':'Google のポップアップを許可してから再試行してください。別のログインは開始されていません。','security.googleCanceled':'キャンセル済み','security.googleCanceledHelp':'Google への接続をキャンセルしました。アカウントは変更されていません。','security.googleReauthRequired':'再認証','security.googleReauthHelp':'接続を解除する前に Google ログインを確認してください。','security.googleNetworkFailed':'接続できませんでした','security.googleRetryHelp':'接続を確認して再試行してください。トレーナーデータは変更されていません。','security.googleNeedsAttention':'確認が必要です','security.googleLifecycleHelp':'操作中にログイン状態が変わりました。このアカウントからやり直してください。','security.googleBoundaryHelp':'アカウントの安全確認に合格しなかったため、Google は変更されませんでした。','security.googlePopupOnly':'このリリースでは Google ポップアップを使用してください。リダイレクトログインは無効です。','security.googleOnboardingRequired':'Google の確認が完了しました。トレーナーハンドルを選んでください。','security.googleSecureClaimRequired':'このハンドルは利用できます。安全な取得サービスが設定されるまでアカウント作成は無効です。','security.googleHandleUnavailable':'そのトレーナーハンドルは利用できないか、確認できませんでした。','providerOnboarding.title':'PoGo Trades の設定を完了','providerOnboarding.description':'Google ログインを確認しました。トレーナーハンドルを明示的に選んでください。Google プロフィールはトレーナーIDに使用しません。','providerOnboarding.handle':'トレーナーハンドル','providerOnboarding.handlePlaceholder':'Pokémon GO のトレーナー名','providerOnboarding.friendCode':'フレンドコード（任意）','providerOnboarding.check':'ハンドルを確認','providerOnboarding.cancel':'キャンセル'
    ,'security.usernamePinNotConfigured':'このプロバイダー専用アカウントにはトレーナー名と PIN が設定されていません。','security.googleLegacyMigrationRequired':'この既存アカウントは、Google ログインを続ける前に従来のID移行を完了する必要があります。','security.googleCreationNotReady':'従来の名前空間が確認されるまで、新しいプロバイダーアカウントの作成は無効です。','security.googleCreationVerifying':'正確なアカウント結果を確認しています。アカウントを再作成しないでください。','providerOnboarding.ready':'名前の事前確認が完了しました。アカウントを作成して最終的に取得してください。','providerOnboarding.create':'アカウントを作成','providerOnboarding.verify':'アカウントを確認','providerOnboarding.checking':'名前を確認中…','providerOnboarding.creating':'アカウントを作成中…','providerOnboarding.verifying':'アカウントを確認中…'
    ,'security.googleReady':'接続の準備完了','security.googleReadyHelp':'アカウントの安全確認が完了しました。続行して Google を開いてください。'
    ,'settings.profileSharingSummary':'トレーナー情報と共有できる詳細を管理します。','settings.friendCodeHelp':'12桁。トレーナープロフィールを共有すると含まれます。','settings.profileSharedOptional':'任意。プロフィールを共有すると含まれます。','settings.profileNoChanges':'未保存の変更はありません','settings.profileUnsaved':'未保存の変更があります','settings.discardChanges':'変更を破棄','settings.saveChanges':'変更を保存'
    ,'export.artUnavailable':'画像なし'
    ,'restored.copySearch':"検索式をコピー",'restored.searchDetails':"検索の詳細"
    ,'safeTransfer.temporarilyUnavailable':'完全な希望リストを確認しているため、安全な転送検索は一時的に利用できません。'
    ,'safeTransfer.candidate.scope':'選択範囲：{trainers}','safeTransfer.candidate.loading':'サーバーで確認済みの共有希望を確認中…','safeTransfer.candidate.blocked':'検索を作成するには、完全で最新の選択範囲スナップショットが必要です。','safeTransfer.candidate.ready':'希望する{protected}種を保護した後の候補は{candidates}種です。','safeTransfer.candidate.empty':'この選択範囲のスナップショットには候補種が残っていません。','safeTransfer.candidate.copy':'{total}個中{part}個目をコピー','safeTransfer.candidate.copied':'コピーしました。','safeTransfer.candidate.copyFailed':'コピーできませんでした。現在の検索文字列を手動コピー用に下に残しました。'
    ,'contextSearch.copyProtected':'保護検索をコピー','contextSearch.copyBroad':'特別条件の広い検索をコピー','contextSearch.mixedHelp':'通常の希望には保護検索を使います。特別条件や正確な姿は、必要な候補を除外しないよう別の広い種族検索を使います。'
,
"request.sending":"送信中…",
"request.unconfirmed":"送信はまだ確認できません。この画面のまま再試行すると同じリクエストを確認します。",
"import.unsupported":"未対応の入力です。図鑑番号と対応する英語の条件を & で指定してください。除外・範囲・CP・完全な検索式は使えません。",
"import.ambiguous":"複数の姿が一致しました。未選択で表示します。欲しい姿や衣装を選んでください。「すべて選択」は表示中の全候補を選びます。",
"share.liveList":"公開リンク",
"share.liveCaption":"誰でも開ける公開ページ",

"share.searchCaption":"自分のゲーム内ポケモンを検索",
"background.unavailable":"背景を表示できません",
"background.addSeparate":"背景付きの希望を別に追加します。既存の希望は残ります。",
"share.backgrounds":"背景",
"share.backgroundFor":"{name}の背景",
"share.noBackground":"背景なし",
"share.imageSnapshot":"画像",
"share.textSnapshot":"プレーンテキスト",
"share.snapshotCaption":"選択内容のスナップショット",
"share.partialLink":"公開リンクは全リストを含みます。リンクには「全リスト」を選択してください。選択分のみなら画像・テキスト・ゲーム検索を使えます。",
"share.liveHelp":"公開リンク",
"share.publicFields":"公開プロフィールと希望のメモが表示されます。保存した変更はこの公開リンクに反映されます。",
"share.gameLanguage":"Pokémon GOの言語",
"share.searchLimits":"種族の候補検索です。姿や条件はゲーム内で確認してください。4★・交換済・シャドウ・リトレーン・背景・CP2500超を除外し、色違い希望がない場合は色違いも除外します。",
"share.textCopied":"テキストをコピーしました。",
"events.localTime":"現地時刻の時間帯 · 端末：{zone}",
"events.fixedTime":"世界同時開催 · {zone}で表示",
"events.dateOnlyTime":"日付のみ提供、正確な時間は未提供",
"events.bonusLastKnown":"前回確認した情報（再確認が必要）",
"events.sourceEnglish":"情報元の詳細は英語です",
"events.detailsPending":"イベントの内容は「詳細」と情報元で確認できます。",
"events.allBonuses":"全{count}件のボーナス・条件",
"events.detailsChecked":"詳細の確認日時：{date}",
"events.boundaryHours":"{start}開始・{end}終了",
"events.localTimeShort":"現地時間",
"events.yourTimeShort":"端末の現地時間",
"events.venueTimeShort":"会場時刻・タイムゾーン未確認",
"events.dayPlanner":"日別の予定",
"events.plannerDate":"{date}：時間限定イベント{count}件。開始・終了を確認。",
"events.timedLegend":"数字は時間限定イベントの件数です。日付を選ぶと開始・終了・開催時間を確認できます。",
"events.timedDay":"時間限定イベント",
"events.startingDay":"開始",
"events.endingDay":"終了",
"events.uncertainDay":"開催時刻の確認が必要",
"events.noTimedDay":"短時間のイベントは掲載されていません。",
"events.alsoOngoing":"期間中のイベント（{count}件）",
"events.bonuses":"ボーナス",
"events.bonusesUnknown":"このフィードにはボーナスの詳細がありません。ボーナスがないという意味ではありません。情報元で確認してください。",
"events.feedStatus":"イベント情報",
"events.staleFeed":"保存済みのイベントを表示中",
"events.checked":"最終確認：{date}",
"events.savedSchedule":"予定の保存日：{date}",
"events.notChecked":"未確認",
"events.sourceDisclaimer":"コミュニティのフィードです。公式確認済みではなく、詳細の不足や変更があります。原文は英語の場合があります。",
"events.officialNews":"公式ニュース",
"events.refresh":"更新",
"events.refreshing":"確認中…",
"events.encounters":"出会えるポケモン",
"events.raidBosses":"レイドボス",
"events.research":"リサーチのタスクと報酬",
"events.tickets":"無料・有料の参加条件",
"events.ticketUnknown":"参加料金と条件はこのフィードでは確実に提供されません。無料とは限りません。情報元や公式発表を確認してください。",
"events.detailsUnknown":"このフィードでは未提供です。イベント情報元で詳細を確認してください。",
"events.hoursUnknown":"正確な時間は未提供",
"events.sourceDetails":"イベント情報元を開く"
,
"share.watching":"接続中は公開版の更新を表示します。所有者側で公開待ちの場合があります。",
"share.offlineCopy":"オフライン · 前回の公開版を表示中。更新は確認できません。",
"share.refreshCopy":"公開スナップショット · 再読み込みで更新を確認。",
"share.unavailableCopy":"公開リストを利用できません。再試行して確認してください。",
"share.reconnectingCopy":"接続が戻りました · 公開版の更新を待っています。"
,
"import.conflicting":"同じ姿には条件を1組だけ選択してください。変更は保存されていません。"
,
"shortcuts.editWant":"ポケモン名から優先度や詳細を編集",
"shortcuts.saveWant":"編集画面で保存。Esc は保存せず閉じます"
,
"share.previewSelection":"選択した希望をプレビュー",
"events.sources":"情報元と制限"
,
"share.moreFormats":"その他の形式 · 全リスト",
"share.fullExportsHelp":"これらは現在の全希望リストを出力します。Markdown にはプロフィールの連絡先も含まれます。「全リスト」を選ぶと使用できます。",
"share.copyFullMarkdown":"全リストをMarkdownでコピー",
"share.downloadFullCsv":"全リストをCSVで保存"
,
"events.venueUnknown":"会場の時刻はフィードの値です。会場のタイムゾーンが未提供のためカウントダウンは表示しません。情報元を確認してください。"
,
"settings.savingChanges":"変更を保存中…",
"profile.savedQueued":"プロフィールを端末に保存しました。アカウントへの同期は待機中です。",
"profile.savedOnDevice":"プロフィールをこの端末に保存しました。アカウントへの同期は未確認です。",
"profile.saveUnconfirmed":"変更を確認できません。下書きは残っています。接続を確認して再試行してください。",
"profile.pinMetadataQueued":"PIN を更新しました。アカウント情報の同期は待機中です。新しい PIN を使用してください。",
"profile.pinMetadataUnconfirmed":"PIN の更新は確認されましたが、アカウント情報の同期は未確認です。新しい PIN を保管し、同期状況を確認してください。",
"settings.appearanceQueued":"外観を端末に保存しました。アカウント同期は待機中です。",
"settings.appearanceLocal":"外観をこの端末に保存しました。アカウント同期は未確認です。",
"admin.roleNeedsConnection":"役割を変更するには接続が必要です。役割の変更は予約されていません。",
"admin.roleQueued":"役割の変更を予約しました。サーバーでの権限変更は未確認です。",
"admin.roleUnconfirmed":"役割の変更を確認できません。同期状況を確認してから再試行してください。",
"admin.requestDenialUnconfirmed":"申請の拒否を確認できません。最新の状態を確認してから再試行してください。"
,
"events.groupVenueUnknown":"会場時刻は未確認"
    ,"share.format":"形式"
    ,"share.gameSearch":"Pokémon GOの検索文字列"
    ,"catalogue.releaseUnverified":"実装未確認"
    ,"catalogue.releaseAnnounced":"発表済み"
    ,"costume.shinyNotReleased":"この衣装の色違いは未実装です。"
    ,"costume.shinyYearRequired":"色違いを指定する前に、探偵ピカチュウの年を選んでください。"
    ,"costume.genderOnly":"{gender}のみ"
    ,"costume.savedConflict":"保存済みの値を確認してください"
    ,"costume.genderConflict":"この衣装では保存された性別が登場していません。登録内容は変更していません。修正する場合のみ、有効な性別を選んでください。"
    ,"wantEditor.add":"欲しいポケモンを追加"
    ,"wantEditor.pokemon":"ポケモン"
    ,"costume.genderUnsupported":"{name}：保存された性別は、この衣装で登場したものと一致しません。"
    ,"wantEditor.options":"オプション"
    ,"wantEditor.listPriority":"リストの優先度"
    ,"wantEditor.change":"変更"
    ,"wantEditor.noPriority":"なし"
    ,"wantEditor.preferences":"希望条件"
    ,"wantEditor.optional":"任意"
    ,"wantEditor.morePreferences":"その他の希望条件"
    ,"wantEditor.genderPreference":"性別の希望"
    ,"wantEditor.anyGender":"指定なし"
    ,"wantEditor.genderless":"該当なし"
    ,"wantEditor.edit":"ポケモンを編集"
    ,"wantEditor.addAction":"リストに追加"
    ,"wantEditor.saveChanges":"変更を保存"
    ,"wantEditor.releasedGender":"登場済みの性別：{gender}"
    ,"workflow.priorityFilter":"優先度で絞り込む"
    ,"workflow.priorityEmpty":"優先度が{priority}のポケモンはいません。"
    ,"workflow.selectedOtherPriorities":"他の優先度で{count}件選択中です。選択した項目の共有に含まれます。",
"share.markdownFormat":"Markdown",
"share.csvFormat":"CSV",
"share.copyPlainText":"プレーンテキストをコピー",
"share.copyMarkdown":"Markdownをコピー",
"share.downloadCsv":"CSVを保存",
"share.fullFormatScope":"MarkdownまたはCSVを出力するには「全リスト」を選択してください。",
"share.markdownDetails":"プロフィールの連絡先と希望のメモを含む全リスト。",
"share.csvDetails":"希望の全リストを1項目1行で出力します。",
"share.copyLink":"リンクをコピー",
"share.updateCopyLink":"更新してリンクをコピー",
"share.retryCopyLink":"再試行してリンクをコピー",
"share.syncPending":"同期を待っています…",
"share.copyingLink":"コピー中…",
"share.publicationUnconfirmed":"公開を確認できませんでした。編集内容は保持されています。再試行してください。",
"share.linkReady":"リンクを利用できます。",
"share.linkCopied":"リンクをコピーしました。",
"share.linkCopyFailed":"コピーできませんでした。下の選択されたリンクを使うか、再試行してください。",
"share.checkListDetails":"リストの詳細を確認",
"share.linkUnavailable":"共有を利用できません",
"updates.title":"更新情報","updates.latestTitle":"姿の指定とお気に入り","updates.clarify":"未指定のリクエストに模様や姿を指定するか、そのまま残せます。元の項目は、自分で削除するまで残ります。","updates.favorites":"お気に入りは公開日時の新しい順に表示され、日時の読み込みも改善されました。","updates.listsTitle":"リスト・共有・画像","updates.options":"オプション画面を整理しました。希望条件の指定は任意です。優先度フィルターで長いリストも探しやすくなりました。","updates.share":"共有形式を1か所で選べます。公開済みの最新リンクをコピーし、リスト変更後は更新して共有できます。","updates.artwork":"通常・色違い・マックスの正確な画像を追加し、重複する候補を整理しました。",
    "accountSync.preservedDetailsAction":"異なる項目を見る"
    ,"accountSync.preservedDetailsLoading":"以前のコピーを確認中…"
    ,"accountSync.preservedDetailsSummary":"以前の記録 {order} 件は内容が同じか、以前の順序が不明なだけです。{different} 件は個別の確認が必要です。"
    ,"accountSync.preservedRemoved":"この項目は現在の保存済みリストから削除されています。以前のコピーは保持されています。"
    ,"accountSync.preservedMissing":"この以前の項目は現在の保存済みリストにありません。"
    ,"accountSync.preservedDeleteRequest":"以前の端末でこの項目の削除が要求されました。その要求は適用されず、確認用に保持されています。"
    ,"accountSync.preservedFavorite":"この以前のお気に入りのトレーナーをアカウントに結び付けられませんでした。"
    ,"accountSync.preservedDifferent":"以前のコピーと現在の保存済み項目には差があります。"
    ,"accountSync.preservedFieldDifference":"{field}：以前 {older}、保存済み {current}。"
    ,"accountSync.preservedNoDifferences":"確認が必要な内容の差はありません。"
    ,"accountSync.fieldBackground":"背景"

    ,"backgroundBatch.addMore":"背景をさらに追加…"
    ,"backgroundBatch.existingUnchanged":"既存のリクエストは変更されません。ここでの設定は新しい背景にのみ適用されます。"
    ,"backgroundBatch.backToEdit":"編集に戻る"
    ,"backgroundBatch.multiple":"背景を複数選択"
    ,"backgroundBatch.single":"背景を1つ選択"
    ,"backgroundBatch.alreadyAdded":"リストに追加済み"
    ,"backgroundBatch.selectAll":"未追加をすべて選択"
    ,"backgroundBatch.clear":"選択を解除"
    ,"backgroundBatch.selected":"{count}件を選択中。優先度と希望条件はすべてに適用されます。"
    ,"backgroundBatch.choose":"未追加の背景を1つ以上選択してください。"
    ,"backgroundBatch.addOne":"背景を1件追加"
    ,"backgroundBatch.addMany":"背景を{count}件追加"
    ,"backgroundBatch.add":"背景を追加"
,
"addFlow.continue":"次へ",
"addFlow.choose":"探しているポケモンを選んでください。",
"addFlow.review":"追加する前に希望条件を確認してください。まだ保存されていません。",
"addFlow.priorityHelp":"どのくらい欲しいですか？",
"addFlow.size":"サイズ",
"addFlow.any":"指定なし",
"addFlow.sizeConflict":"この項目には両方のサイズがあります。保存前に一つ選んでください。",
"addFlow.details":"特定のすがたや詳細",
"addFlow.lucky":"キラ交換",
"addFlow.luckyHelp":"希望する結果であり、保証ではありません。",
"addFlow.noteHelp":"リストを公開するとメモも表示されます。"
,
"addFlow.addPokemon":"{name}を追加",
"addFlow.duplicate":"このポケモンはすでにリストにあります。この画面を閉じて既存の項目を編集してください。",
"wantsView.heading":"{trainer}と比較",
"wantsView.mine":"自分",
"wantsView.shared":"共有リスト",
"wantsView.both":"お互いの希望",
"wantsView.them":"相手だけの希望",
"wantsView.me":"自分だけの希望",
"wantsView.summary":"自分のリスト · {mine} / {trainer} · {theirs}",
"wantsView.lookup":"両方のリストから探す",
"wantsView.find":"ポケモン名やフォルムで探す",
"wantsView.filters":"希望を絞り込む",
"wantsView.all":"すべての希望",
"wantsView.high":"優先度：高",
"wantsView.notes":"メモあり",
"wantsView.diff":"希望条件が異なる",
"wantsView.filterHint":"どちらのリストの優先度とメモも対象です。",
"wantsView.rulesTitle":"「お互いの希望」とは？",
"wantsView.rules":"フォルムと希望条件が一致するものです。優先度やメモは異なっていてもかまいません。",
"wantsView.notListed":"リストにない",
"wantsView.noResults":"この条件では見つかりませんでした",
"wantsView.reset":"すべての希望を表示",
"wantsView.empty":"どちらのリストも空です",
"wantsView.myEmpty":"自分のリストは空です。",
"wantsView.theirEmpty":"{trainer}の希望はまだ共有されていません。",
"wantsView.emptyGroup":"このグループに希望はありません",
"wantsView.minePriority":"自分の優先度：{priority}",
"wantsView.theirPriority":"{trainer}の優先度：{priority}",
"wantsView.theme":"カラーテーマを切り替える",
"wantsView.signin":"必要に応じてログインし、自分のリストと比較できます。",
"wantsView.retry":"再試行",
"wantsView.more":"希望をもっと表示",
"wantsView.listTitle":"{trainer}のリスト",
"wantsView.details":"トレーナー情報",
"wantsView.count":"希望 {count}件",
"wantsView.go":"Pokémon GOの検索",
"wantsView.species":"検索はポケモンの種類までです。詳しいフォルムや希望条件はゲーム内で確認してください。",
"wantsView.readonly":"閲覧のみ",
"wantsView.searchCount":"{count}件の結果",
"wantsView.copyHelp":"Pokémon GOで検索",
"wantsView.compare":"自分のリストと比較"
});
})(window);
