import type { LanguageMetadata, LanguageTranslation } from '../types';

export const ja: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: '新規',
            browse: '開く',
        },
        menu: {
            actions: {
                new: '新規...',
                browse: 'すべてのデータベース...',
                save: '保存',
                import: 'データベースをインポート',
                export_sql: 'SQLをエクスポート',
                delete_diagram: '削除',
            },
            edit: {
                edit: '編集',
                undo: '元に戻す',
                redo: 'やり直し',
                clear: 'クリア',
            },
            view: {
                view: '表示',
                show_cardinality: 'カーディナリティを表示',
                show_field_attributes: 'フィールド属性を表示',
                zoom_on_scroll: 'スクロールでズーム',
                show_views: 'データベースビュー',
                theme: 'テーマ',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: 'ヘルプ',
            },
        },

        delete_diagram_alert: {
            title: 'ダイアグラムを削除',
            description:
                'この操作は元に戻せません。これによりダイアグラムが永久に削除されます。',
            cancel: 'キャンセル',
            delete: '削除',
        },

        clear_diagram_alert: {
            title: 'ダイアグラムをクリア',
            description:
                'この操作は元に戻せません。これによりダイアグラム内のすべてのデータが永久に削除されます。',
            cancel: 'キャンセル',
            clear: 'クリア',
        },

        reorder_diagram_alert: {
            title: 'ダイアグラムを自動配置',
            description:
                'この操作によりダイアグラム内のすべてのテーブルが再配置されます。続行しますか？',
            reorder: '自動配置',
            cancel: 'キャンセル',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'コピー失敗',
                description: 'クリップボードがサポートされていません',
            },
            failed: {
                title: 'コピー失敗',
                description:
                    '何かがうまくいきませんでした。もう一度お試しください。',
            },
        },

        theme: {
            system: 'システム',
            light: 'ライト',
            dark: 'ダーク',
        },

        last_saved: '最後に保存された',
        loading_diagram: 'ダイアグラムを読み込み中...',
        select_all: 'すべてを選択',
        clear: 'クリア',
        show_more: 'さらに表示',
        show_less: '表示を減らす',
        // TODO: Translate
        copy_to_clipboard: 'Copy to Clipboard',
        copied: 'Copied!',

        side_panel: {
            tables_section: {
                tables: 'テーブル',
                add_table: 'テーブルを追加',
                add_view: 'ビューを追加',
                collapse: 'すべて折りたたむ',
                all_hidden: 'すべてのテーブルが非表示です',
                show_all: 'すべて表示',

                table: {
                    fields: 'フィールド',
                    nullable: 'NULL可能?',
                    primary_key: '主キー',
                    indexes: 'インデックス',
                    check_constraints: 'チェック制約',
                    comments: 'コメント',
                    no_comments: 'コメントがありません',
                    add_field: 'フィールドを追加',
                    add_index: 'インデックスを追加',
                    add_check: 'チェックを追加',
                    index_select_fields: 'フィールドを選択',
                    no_types_found: 'タイプが見つかりません',
                    field_name: '名前',
                    field_type: 'タイプ',
                    field_actions: {
                        title: 'フィールド属性',
                        unique: 'ユニーク',
                        auto_increment: 'オートインクリメント',
                        comments: 'コメント',
                        no_comments: 'コメントがありません',
                        delete_field: 'フィールドを削除',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: '精度',
                        scale: '小数点以下桁数',
                    },
                    index_actions: {
                        title: 'インデックス属性',
                        name: '名前',
                        unique: 'ユニーク',
                        index_type: 'インデックスタイプ',
                        delete_index: 'インデックスを削除',
                    },
                    check_constraint_actions: {
                        expression: '式',
                        delete: 'チェック制約を削除',
                    },
                    table_actions: {
                        change_schema: 'スキーマを変更',
                        add_field: 'フィールドを追加',
                        add_index: 'インデックスを追加',
                        duplicate_table: 'Duplicate Table', // TODO: Translate
                        delete_table: 'テーブルを削除',
                    },
                },
                empty_state: {
                    title: 'テーブルがありません',
                },
            },
            refs_section: {
                add_relationship: 'リレーションシップを追加',
                relationships: 'リレーションシップ',
                dependencies: '依存関係',
                relationship: {
                    cardinality: 'カーディナリティ',
                    delete_relationship: '削除',
                    switch_tables: 'テーブルを入れ替え',
                },
                dependency: {
                    delete_dependency: '削除',
                },
                empty_state: {
                    title: 'リレーションシップがありません',
                },
            },

            areas_section: {
                add_area: 'エリアを追加',

                area: {
                    area_actions: {
                        delete_area: 'エリアを削除',
                    },
                },
                empty_state: {
                    title: 'エリアがありません',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'エリア',
                    notes: 'ノート',
                },
            },

            notes_section: {
                add_note: 'ノートを追加',
                empty_state: {
                    title: 'ノートがありません',
                },
                note: {
                    empty_note: '空のノート',
                    note_actions: {
                        edit_content: 'コンテンツを編集',
                        delete_note: 'ノートを削除',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'カスタム型',
                new_type: '新しい型',
                empty_state: {
                    title: 'カスタム型がありません',
                },
                custom_type: {
                    kind: '種類',
                    enum_values: '列挙値',
                    composite_fields: 'フィールド',
                    no_fields: 'フィールドが定義されていません',
                    no_values: '列挙値が定義されていません',
                    field_name_placeholder: 'フィールド名',
                    field_type_placeholder: '型を選択',
                    add_field: 'フィールドを追加',
                    custom_type_actions: {
                        highlight_fields: 'フィールドをハイライト',
                        clear_field_highlight: 'ハイライトを解除',
                    },
                    delete_custom_type: '型を削除',
                },
            },
        },

        toolbar: {
            zoom_in: 'ズームイン',
            zoom_out: 'ズームアウト',
            show_all: 'すべて表示',
            undo: '元に戻す',
            redo: 'やり直し',
            reorder_diagram: 'ダイアグラムを自動配置',
            // TODO: Translate
            highlight_overlapping_tables: 'Highlight Overlapping Tables',
            custom_type_highlight_tooltip:
                '「{{typeName}}」をハイライト中 - クリックで解除',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'データベースは何ですか？',
                description: '各データベースには独自の機能と能力があります。',
            },

            import_database: {
                title: 'データベースをインポート',
                database_edition: 'データベースエディション:',
                step_1: 'このスクリプトをデータベースで実行してください:',
                step_2: 'ここにスクリプトの結果を貼り付けてください →',
                ssms_instructions: {
                    button_text: 'SSMSの手順',
                    title: '手順',
                    step_1: 'ツール > オプション > クエリ結果 > SQL Serverに移動します。',
                    step_2: '「グリッドへの結果」を使用している場合、XML以外のデータの最大取得文字数を変更してください（9999999に設定）。',
                },
                status: {
                    ready: 'インポートできます',
                    tables: 'テーブル: {{number}}',
                    columns: 'カラム: {{number}}',
                    relationships: 'リレーションシップ: {{number}}',
                    views: 'ビュー: {{number}}',
                    warnings: '警告: {{number}}',
                },
                query_problem: {
                    cut_off:
                        '結果が不完全です。途中で切れています。多くのデータベースツールは長い値を省略します。その上限を上げるか、結果をファイルに保存してから、すべてを貼り付けてください。',
                    no_tables:
                        '結果にテーブルが含まれていません。クエリは接続中のデータベースを読み取ります。テーブルのあるデータベースを選んで、もう一度実行してください。',
                    is_query:
                        'これはクエリであり、その結果ではありません。データベースで実行してから、返された内容を貼り付けてください。',
                    other_method:
                        'これはクエリの結果ではありません。インポートするには「{{method}}」を選んでください。',
                    other_database:
                        'この結果は {{found}} のものですが、{{expected}} が選択されています。ここに表示されているクエリを {{expected}} で実行するか、{{found}} 用に新しいダイアグラムを作成してください。',
                    not_a_result:
                        'これはクエリの結果ではありません。ここに表示されているクエリを実行し、返された内容をすべて貼り付けてください。',
                },
                other_script:
                    'これは {{found}} 用のスクリプトのようですが、{{expected}} が選択されているため、一部が正しく読み取られない可能性があります。インポートするには {{found}} 用に新しいダイアグラムを作成してください。',
                open_file: 'ファイルを開く',
                file_too_large:
                    'このファイルは {{max}} MB を超えています。データを含めずにデータベースをエクスポートし、そのファイルを開いてください。',
                import_failed:
                    'インポートに失敗しました。スクリプトを確認して、もう一度お試しください。',
            },
            select_tables: {
                title: 'インポートするテーブルを選択',
                limit: '一度にインポートできるのは最大 {{max}} 件です。',
                search: '名前で検索',
                all_tables: 'すべてのテーブル: {{number}}',
                all_views: 'すべてのビュー: {{number}}',
                selected: '選択中: {{number}}',
                no_results: '「{{search}}」に一致するものはありません。',
            },
            back: '戻る',
            // TODO: Translate
            import_from_file: 'Import from File',
            empty_diagram: '空のデータベース',
            import: 'インポート',
        },

        open_diagram_dialog: {
            title: 'データベースを開く',
            description: '以下のリストからダイアグラムを選択してください。',
            table_columns: {
                name: '名前',
                last_modified: '最終更新日',
                tables_count: 'テーブル数',
            },
            cancel: 'キャンセル',
            open: '開く',
            new_database: '新しいデータベース',

            diagram_actions: {
                open: '開く',
                duplicate: '複製',
                delete: '削除',
            },
        },

        create_relationship_dialog: {
            title: 'リレーションシップを作成',
            primary_table: '主テーブル',
            primary_field: '主フィールド',
            referenced_table: '参照テーブル',
            referenced_field: '参照フィールド',
            primary_table_placeholder: 'テーブルを選択',
            primary_field_placeholder: 'フィールドを選択',
            referenced_table_placeholder: 'テーブルを選択',
            referenced_field_placeholder: 'フィールドを選択',
            no_tables_found: 'テーブルが見つかりません',
            no_fields_found: 'フィールドが見つかりません',
            create: '作成',
            cancel: 'キャンセル',
        },

        import_database_dialog: {
            title: '現在のダイアグラムにインポート',
        },

        export_image_dialog: {
            title: '画像をエクスポート',
            description: 'エクスポートの倍率を選択してください:',
            scale_1x: '1x (低画質)',
            scale_2x: '2x (通常画質)',
            scale_4x: '4x (最高画質)',
            cancel: 'キャンセル',
            export: 'エクスポート',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'スキーマを選択',
            description:
                '現在、複数のスキーマが表示されています。新しいテーブル用に1つを選択してください。',
            cancel: 'キャンセル',
            confirm: '確認',
        },

        update_table_schema_dialog: {
            title: 'スキーマを変更',
            description: 'テーブル「{{tableName}}」のスキーマを更新',
            cancel: 'キャンセル',
            confirm: '変更',
        },

        create_table_schema_dialog: {
            title: '新しいスキーマを作成',
            description:
                'スキーマがまだ存在しません。テーブルを整理するために最初のスキーマを作成してください。',
            create: '作成',
            cancel: 'キャンセル',
        },

        // TODO: Translate
        // TODO: Translate
        import_diagram_dialog: {
            title: 'Import Diagram',
            description: 'Paste the diagram JSON below:',
            cancel: 'Cancel',
            import: 'Import',
            error: {
                title: 'Error importing diagram',
                description:
                    'The diagram JSON is invalid. Please check the JSON and try again.',
            },
        },
        // TODO: Translate
        import_dbml_dialog: {
            error: {
                description: 'Failed to parse DBML. Please check the syntax.',
            },
        },
        relationship_type: {
            one_to_one: '1対1',
            one_to_many: '1対多',
            many_to_one: '多対1',
            many_to_many: '多対多',
        },

        canvas_context_menu: {
            new_table: '新しいテーブル',
            new_view: '新しいビュー',
            new_relationship: '新しいリレーションシップ',
            new_area: '新しいエリア',
            new_note: '新しいメモ',
        },

        table_node_context_menu: {
            edit_table: 'テーブルを編集',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'エリアに移動',
            no_area: 'エリアなし',
        },

        canvas: {
            all_tables_hidden: 'すべてのテーブルが非表示です',
            show_all_tables: 'すべて表示',
        },

        // TODO: Add translations
        snap_to_grid_tooltip: 'Snap to Grid (Hold {{key}})',

        tool_tips: {
            double_click_to_edit: 'ダブルクリックして編集',
        },

        language_select: {
            change_language: '言語',
        },

        on: 'オン',
        off: 'オフ',
    },
};

export const jaMetadata: LanguageMetadata = {
    name: 'Japanese',
    nativeName: '日本語',
    code: 'ja',
};
