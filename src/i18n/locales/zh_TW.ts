import type { LanguageMetadata, LanguageTranslation } from '../types';

export const zh_TW: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: '新建',
            browse: '開啟',
        },
        menu: {
            actions: {
                new: '新增...',
                browse: '所有資料庫...',
                save: '儲存',
                import: '匯入資料庫',
                export_sql: '匯出 SQL',
                delete_diagram: '刪除',
            },
            edit: {
                edit: '編輯',
                undo: '復原',
                redo: '重做',
                clear: '清除',
            },
            view: {
                view: '檢視',
                show_cardinality: '顯示基數',
                show_field_attributes: '顯示欄位屬性',
                zoom_on_scroll: '滾動縮放',
                show_views: '資料庫檢視',
                theme: '主題',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: '幫助',
            },
        },

        delete_diagram_alert: {
            title: '刪除圖表',
            description: '此操作無法復原，圖表將被永久刪除。',
            cancel: '取消',
            delete: '刪除',
        },

        clear_diagram_alert: {
            title: '清除圖表',
            description: '此操作無法復原，圖表中的所有資料將被永久刪除。',
            cancel: '取消',
            clear: '清除',
        },

        reorder_diagram_alert: {
            title: '自動排列圖表',
            description: '此操作將重新排列圖表中的所有表格。是否繼續？',
            reorder: '自動排列',
            cancel: '取消',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: '複製失敗',
                description: '不支援剪貼簿',
            },
            failed: {
                title: '複製失敗',
                description: '出現問題。請再試一次。',
            },
        },

        theme: {
            system: '系統',
            light: '淺色',
            dark: '深色',
        },

        last_saved: '上次儲存於',
        loading_diagram: '正在載入圖表...',
        select_all: '全選',
        clear: '清除',
        show_more: '顯示更多',
        show_less: '顯示較少',
        copy_to_clipboard: '複製到剪貼簿',
        copied: '已複製！',

        side_panel: {
            tables_section: {
                tables: '表格',
                add_table: '新增表格',
                add_view: '新增檢視',
                collapse: '全部摺疊',
                all_hidden: '所有表格已隱藏',
                show_all: '顯示全部',

                table: {
                    fields: '欄位',
                    nullable: '可為 NULL?',
                    primary_key: '主鍵',
                    indexes: '索引',
                    check_constraints: '檢查約束',
                    comments: '註解',
                    no_comments: '無註解',
                    add_field: '新增欄位',
                    add_index: '新增索引',
                    add_check: '新增檢查',
                    index_select_fields: '選擇欄位',
                    no_types_found: '未找到類型',
                    field_name: '名稱',
                    field_type: '類型',
                    field_actions: {
                        title: '欄位屬性',
                        unique: '唯一',
                        auto_increment: '自動遞增',
                        comments: '註解',
                        no_comments: '無註解',
                        delete_field: '刪除欄位',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: '精度',
                        scale: '小數位',
                    },
                    index_actions: {
                        title: '索引屬性',
                        name: '名稱',
                        unique: '唯一',
                        index_type: '索引類型',
                        delete_index: '刪除索引',
                    },
                    check_constraint_actions: {
                        expression: '運算式',
                        delete: '刪除檢查約束',
                    },
                    table_actions: {
                        change_schema: '變更 Schema',
                        add_field: '新增欄位',
                        add_index: '新增索引',
                        duplicate_table: 'Duplicate Table', // TODO: Translate
                        delete_table: '刪除表格',
                    },
                },
                empty_state: {
                    title: '尚無表格',
                },
            },
            refs_section: {
                add_relationship: '新增關聯',
                relationships: '關聯',
                dependencies: '相依性',
                relationship: {
                    cardinality: '基數',
                    delete_relationship: '刪除',
                    switch_tables: '切換表格',
                },
                dependency: {
                    delete_dependency: '刪除',
                },
                empty_state: {
                    title: '尚無關聯',
                },
            },

            areas_section: {
                add_area: '新增區域',

                area: {
                    area_actions: {
                        delete_area: '刪除區域',
                    },
                },
                empty_state: {
                    title: '沒有區域',
                },
            },

            visuals_section: {
                tabs: {
                    areas: '區域',
                    notes: '筆記',
                },
            },

            notes_section: {
                add_note: '新增筆記',
                empty_state: {
                    title: '沒有筆記',
                },
                note: {
                    empty_note: '空白筆記',
                    note_actions: {
                        edit_content: '編輯內容',
                        delete_note: '刪除筆記',
                    },
                },
            },

            custom_types_section: {
                custom_types: '自訂類型',
                new_type: '新類型',
                empty_state: {
                    title: '沒有自訂類型',
                },
                custom_type: {
                    kind: '類型',
                    enum_values: '列舉值',
                    composite_fields: '欄位',
                    no_fields: '未定義欄位',
                    no_values: '沒有定義列舉值',
                    field_name_placeholder: '欄位名稱',
                    field_type_placeholder: '選擇類型',
                    add_field: '新增欄位',
                    custom_type_actions: {
                        highlight_fields: '突出顯示欄位',
                        clear_field_highlight: '清除突出顯示',
                    },
                    delete_custom_type: '刪除類型',
                },
            },
        },

        toolbar: {
            zoom_in: '放大',
            zoom_out: '縮小',
            show_all: '顯示全部',
            undo: '復原',
            redo: '重做',
            reorder_diagram: '自動排列圖表',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: '突出顯示重疊表格',
        },

        new_diagram_dialog: {
            database_selection: {
                title: '您使用的是哪種資料庫？',
                description: '每種資料庫都有其獨特的功能和能力。',
            },

            import_database: {
                title: '匯入資料庫',
                database_edition: '資料庫版本:',
                step_1: '請在資料庫中執行以下腳本:',
                step_2: '將腳本結果貼到此處 →',
                ssms_instructions: {
                    button_text: 'SSMS 操作步驟',
                    title: '操作步驟',
                    step_1: '導航至 工具 > 選項 > 查詢結果 > SQL Server。',
                    step_2: '若使用「結果至網格」，請更改非 XML 資料的最大取得字元數（設定為 9999999）。',
                },
                status: {
                    ready: '可以匯入',
                    tables: '表格：{{number}}',
                    columns: '欄：{{number}}',
                    relationships: '關聯：{{number}}',
                    views: '檢視：{{number}}',
                    warnings: '警告：{{number}}',
                },
                query_problem: {
                    cut_off:
                        '結果不完整：它在中途被截斷了。許多資料庫工具會縮短較長的值。請提高該限制，或將結果儲存到檔案，然後貼上全部內容。',
                    no_tables:
                        '結果中沒有表格。查詢讀取的是您目前連線的資料庫：請選擇包含您表格的資料庫，然後重新執行。',
                    is_query:
                        '這是查詢本身，而不是它的結果。請在您的資料庫中執行它，然後貼上傳回的內容。',
                    other_method:
                        '這不是查詢的結果。請選擇「{{method}}」來匯入它。',
                    other_database:
                        '此結果來自 {{found}}，但目前選擇的是 {{expected}}。請在 {{expected}} 中執行此處顯示的查詢，或為 {{found}} 建立新的圖表。',
                    not_a_result:
                        '這不是查詢的結果。請執行此處顯示的查詢，並貼上它傳回的全部內容。',
                },
                other_script:
                    '這看起來是 {{found}} 的腳本，但目前選擇的是 {{expected}}，因此部分內容可能會被錯誤讀取。請為 {{found}} 建立新的圖表來匯入它。',
                open_file: '開啟檔案',
                file_too_large:
                    '此檔案大於 {{max}} MB。請匯出不含資料的資料庫，然後開啟該檔案。',
                import_failed: '匯入失敗。請檢查腳本後再試一次。',
            },
            select_tables: {
                title: '選擇要匯入的表格',
                limit: '一次最多可匯入 {{max}} 個。',
                search: '依名稱搜尋',
                all_tables: '所有表格：{{number}}',
                all_views: '所有檢視：{{number}}',
                selected: '已選擇：{{number}}',
                no_results: '沒有與「{{search}}」相符的內容。',
            },
            import_from_file: '從檔案匯入',
            back: '返回',
            empty_diagram: '空資料庫',
            import: '匯入',
        },

        open_diagram_dialog: {
            title: '開啟資料庫',
            description: '請從以下列表中選擇一個圖表。',
            table_columns: {
                name: '名稱',
                last_modified: '最後修改時間',
                tables_count: '表格數',
            },
            cancel: '取消',
            open: '開啟',
            new_database: '新建資料庫',

            diagram_actions: {
                open: '開啟',
                duplicate: '複製',
                delete: '刪除',
            },
        },

        create_relationship_dialog: {
            title: '新增關聯',
            primary_table: '主表格',
            primary_field: '主欄位',
            referenced_table: '參照表格',
            referenced_field: '參照欄位',
            primary_table_placeholder: '選擇表格',
            primary_field_placeholder: '選擇欄位',
            referenced_table_placeholder: '選擇表格',
            referenced_field_placeholder: '選擇欄位',
            no_tables_found: '未找到表格',
            no_fields_found: '未找到欄位',
            create: '建立',
            cancel: '取消',
        },

        import_database_dialog: {
            title: '匯入至當前圖表',
        },

        export_image_dialog: {
            title: '匯出圖片',
            description: '請選擇匯出的倍率:',
            scale_1x: '1x (低品質)',
            scale_2x: '2x (普通品質)',
            scale_4x: '4x (最佳品質)',
            cancel: '取消',
            export: '匯出',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: '選擇 Schema',
            description: '目前顯示多個 Schema，請為新表格選擇一個。',
            cancel: '取消',
            confirm: '確認',
        },

        update_table_schema_dialog: {
            title: '變更 Schema',
            description: '更新表格「{{tableName}}」的 Schema',
            cancel: '取消',
            confirm: '變更',
        },

        create_table_schema_dialog: {
            title: '建立新 Schema',
            description:
                '尚未存在任何 Schema。建立您的第一個 Schema 來組織您的表格。',
            create: '建立',
            cancel: '取消',
        },

        import_diagram_dialog: {
            title: '匯入圖表',
            description: '請在下方貼上圖表的 JSON：',
            cancel: '取消',
            import: '匯入',
            error: {
                title: '匯入圖表時發生錯誤',
                description: '圖表的 JSON 無效。請檢查 JSON 後再試一次。',
            },
        },
        // TODO: Translate
        import_dbml_dialog: {
            error: {
                description: 'Failed to parse DBML. Please check the syntax.',
            },
        },
        relationship_type: {
            one_to_one: '一對一',
            one_to_many: '一對多',
            many_to_one: '多對一',
            many_to_many: '多對多',
        },

        canvas_context_menu: {
            new_table: '新建表格',
            new_view: '新檢視',
            new_relationship: '新建關聯',
            new_area: '新區域',
            new_note: '新筆記',
        },

        table_node_context_menu: {
            edit_table: '編輯表格',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: '移動到區域',
            no_area: '無區域',
        },

        canvas: {
            all_tables_hidden: '所有表格已隱藏',
            show_all_tables: '顯示全部',
        },

        snap_to_grid_tooltip: '對齊網格（按住 {{key}}）',

        tool_tips: {
            double_click_to_edit: '雙擊以編輯',
        },

        language_select: {
            change_language: '變更語言',
        },

        on: '開啟',
        off: '關閉',
    },
};

export const zh_TWMetadata: LanguageMetadata = {
    nativeName: '繁體中文',
    name: 'Chinese (Traditional)',
    code: 'zh_TW',
};
