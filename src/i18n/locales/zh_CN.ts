import type { LanguageMetadata, LanguageTranslation } from '../types';

export const zh_CN: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: '新建',
            browse: '打开',
        },
        menu: {
            actions: {
                new: '新建...',
                browse: '所有数据库...',
                save: '保存',
                import: '导入数据库',
                export_sql: '导出 SQL 语句',
                delete_diagram: '删除',
            },
            edit: {
                edit: '编辑',
                undo: '撤销',
                redo: '重做',
                clear: '清空',
            },
            view: {
                view: '视图',
                show_cardinality: '展示基数',
                show_field_attributes: '展示字段属性',
                zoom_on_scroll: '滚动缩放',
                show_views: '数据库视图',
                theme: '主题',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: '帮助',
            },
        },

        delete_diagram_alert: {
            title: '删除关系图',
            description: '此操作无法撤销。这将永久删除关系图。',
            cancel: '取消',
            delete: '删除',
        },

        clear_diagram_alert: {
            title: '清除关系图',
            description: '此操作无法撤销。这将永久删除关系图中的所有数据。',
            cancel: '取消',
            clear: '清空',
        },

        reorder_diagram_alert: {
            title: '自动排列关系图',
            description: '此操作将重新排列关系图中的所有表。是否要继续？',
            reorder: '自动排列',
            cancel: '取消',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: '复制失败',
                description: '不支持剪贴板',
            },
            failed: {
                title: '复制失败',
                description: '出现问题。请再试一次。',
            },
        },

        theme: {
            system: '系统',
            light: '浅色',
            dark: '深色',
        },

        last_saved: '上次保存时间：',
        loading_diagram: '加载关系图...',
        select_all: '全选',
        clear: '清空',
        show_more: '展开',
        show_less: '收起',
        copy_to_clipboard: '复制到剪切板',
        copied: '复制了！',

        side_panel: {
            tables_section: {
                tables: '表',
                add_table: '添加表',
                add_view: '添加视图',
                collapse: '全部折叠',
                all_hidden: '所有表格已隐藏',
                show_all: '显示全部',

                table: {
                    fields: '字段',
                    nullable: '可为空？',
                    primary_key: '主键',
                    indexes: '索引',
                    check_constraints: '检查约束',
                    comments: '注释',
                    no_comments: '空',
                    add_field: '添加字段',
                    add_index: '添加索引',
                    add_check: '添加检查',
                    index_select_fields: '选择字段',
                    no_types_found: '未找到类型',
                    field_name: '名称',
                    field_type: '类型',
                    field_actions: {
                        title: '字段属性',
                        unique: '唯一',
                        auto_increment: '自动递增',
                        comments: '注释',
                        no_comments: '空',
                        delete_field: '删除字段',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: '精度',
                        scale: '小数位',
                    },
                    index_actions: {
                        title: '索引属性',
                        name: '名称',
                        unique: '唯一',
                        index_type: '索引类型',
                        delete_index: '删除索引',
                    },
                    check_constraint_actions: {
                        expression: '表达式',
                        delete: '删除检查约束',
                    },
                    table_actions: {
                        change_schema: '更改模式',
                        add_field: '添加字段',
                        add_index: '添加索引',
                        duplicate_table: 'Duplicate Table', // TODO: Translate
                        delete_table: '删除表',
                    },
                },
                empty_state: {
                    title: '没有表',
                },
            },
            refs_section: {
                add_relationship: '添加关系',
                relationships: '关系',
                dependencies: '依赖关系',
                relationship: {
                    cardinality: '基数',
                    delete_relationship: '删除',
                    switch_tables: '切换表',
                },
                dependency: {
                    delete_dependency: '删除',
                },
                empty_state: {
                    title: '无关系',
                },
            },

            areas_section: {
                add_area: '添加区域',

                area: {
                    area_actions: {
                        delete_area: '删除区域',
                    },
                },
                empty_state: {
                    title: '没有区域',
                },
            },

            visuals_section: {
                tabs: {
                    areas: '区域',
                    notes: '笔记',
                },
            },

            notes_section: {
                add_note: '添加笔记',
                empty_state: {
                    title: '没有笔记',
                },
                note: {
                    empty_note: '空笔记',
                    note_actions: {
                        edit_content: '编辑内容',
                        delete_note: '删除笔记',
                    },
                },
            },

            custom_types_section: {
                custom_types: '自定义类型',
                new_type: '新类型',
                empty_state: {
                    title: '没有自定义类型',
                },
                custom_type: {
                    kind: '类型',
                    enum_values: '枚举值',
                    composite_fields: '字段',
                    no_fields: '未定义字段',
                    no_values: '没有定义枚举值',
                    field_name_placeholder: '字段名称',
                    field_type_placeholder: '选择类型',
                    add_field: '添加字段',
                    custom_type_actions: {
                        highlight_fields: '高亮字段',
                        clear_field_highlight: '清除高亮',
                    },
                    delete_custom_type: '删除类型',
                },
            },
        },

        toolbar: {
            zoom_in: '放大',
            zoom_out: '缩小',
            show_all: '展示全部',
            undo: '撤销',
            redo: '重做',
            reorder_diagram: '自动排列关系图',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: '突出显示重叠的表',
        },

        new_diagram_dialog: {
            database_selection: {
                title: '您是哪种数据库？',
                description: '每种数据库都有其特性和功能。',
            },

            import_database: {
                title: '导入您的数据库',
                database_edition: '数据库类型：',
                step_1: '在您的数据库中执行以下脚本：',
                step_2: '将结果粘贴于此 →',
                ssms_instructions: {
                    button_text: 'SSMS 说明',
                    title: '说明',
                    step_1: '前往 工具 > 选项 > 查询结果 > SQL Server。',
                    // TODO: Add translations
                    step_2: '如果您使用“Result to Grid”功能，请将非 XML 数据的最大提取字符数更改为 9999999。',
                },
                status: {
                    ready: '可以导入',
                    tables: '表：{{number}}',
                    columns: '列：{{number}}',
                    relationships: '关系：{{number}}',
                    views: '视图：{{number}}',
                    warnings: '警告：{{number}}',
                },
                query_problem: {
                    cut_off:
                        '结果不完整：它在中间被截断了。许多数据库工具会缩短较长的值。请提高该限制，或将结果保存到文件中，然后粘贴全部内容。',
                    no_tables:
                        '结果中没有表。查询读取的是您当前连接的数据库：请选择包含您的表的数据库，然后重新运行。',
                    is_query:
                        '这是查询本身，而不是它的结果。请在您的数据库中运行它，然后粘贴返回的内容。',
                    other_method:
                        '这不是查询的结果。请选择“{{method}}”来导入它。',
                    other_database:
                        '此结果来自 {{found}}，但当前选择的是 {{expected}}。请在 {{expected}} 中运行此处显示的查询，或为 {{found}} 创建新的关系图。',
                    not_a_result:
                        '这不是查询的结果。请运行此处显示的查询，并粘贴它返回的全部内容。',
                },
                other_script:
                    '这看起来是 {{found}} 的脚本，但当前选择的是 {{expected}}，因此部分内容可能会被错误读取。请为 {{found}} 创建新的关系图来导入它。',
                open_file: '打开文件',
                file_too_large:
                    '此文件大于 {{max}} MB。请导出不含数据的数据库，然后打开该文件。',
                import_failed: '导入失败。请检查脚本后重试。',
            },
            select_tables: {
                title: '选择要导入的表',
                limit: '一次最多可导入 {{max}} 个。',
                search: '按名称搜索',
                all_tables: '所有表：{{number}}',
                all_views: '所有视图：{{number}}',
                selected: '已选择：{{number}}',
                no_results: '没有与“{{search}}”匹配的内容。',
            },
            import_from_file: '从文件导入',
            back: '上一步',
            empty_diagram: '空数据库',
            import: '导入',
        },

        open_diagram_dialog: {
            title: '打开数据库',
            description: '从下面的列表中选择一个图表打开。',
            table_columns: {
                name: '名称',
                last_modified: '最后修改于',
                tables_count: '表数量',
            },
            cancel: '取消',
            open: '打开',
            new_database: '新建数据库',

            diagram_actions: {
                open: '打开',
                duplicate: '复制',
                delete: '删除',
            },
        },

        create_relationship_dialog: {
            title: '创建关系',
            primary_table: '主表',
            primary_field: '主键字段',
            referenced_table: '被引用表',
            referenced_field: '被引用字段',
            primary_table_placeholder: '选择表',
            primary_field_placeholder: '选择字段',
            referenced_table_placeholder: '选择表',
            referenced_field_placeholder: '选择字段',
            no_tables_found: '未找到表',
            no_fields_found: '未找到字段',
            create: '创建',
            cancel: '取消',
        },

        import_database_dialog: {
            title: '导入到当前关系图',
        },

        export_image_dialog: {
            title: '导出图片',
            description: '选择导出的缩放比例：',
            scale_1x: '1x (低质量)',
            scale_2x: '2x (普通质量)',
            scale_4x: '4x (最佳质量)',
            cancel: '取消',
            export: '导出',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: '选择模式',
            description: '当前显示多个模式。请选择一个用于新表。',
            cancel: '取消',
            confirm: '确认',
        },

        update_table_schema_dialog: {
            title: '更改模式',
            description: '更新表 "{{tableName}}" 的模式。',
            cancel: '取消',
            confirm: '更改',
        },

        create_table_schema_dialog: {
            title: '创建新模式',
            description: '尚未存在任何模式。创建您的第一个模式来组织您的表。',
            create: '创建',
            cancel: '取消',
        },

        import_diagram_dialog: {
            title: '导入关系图',
            description: '在下方粘贴关系图的 JSON：',
            cancel: '取消',
            import: '导入',
            error: {
                title: '导入关系图时出错',
                description: '关系图的 JSON 无效。请检查 JSON 后重试。',
            },
        },
        // TODO: Translate
        import_dbml_dialog: {
            error: {
                description: 'Failed to parse DBML. Please check the syntax.',
            },
        },
        relationship_type: {
            one_to_one: '一对一',
            one_to_many: '一对多',
            many_to_one: '多对一',
            many_to_many: '多对多',
        },

        canvas_context_menu: {
            new_table: '新建表',
            new_view: '新建视图',
            new_relationship: '新建关系',
            new_area: '新建区域',
            new_note: '新笔记',
        },

        table_node_context_menu: {
            edit_table: '编辑表',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: '移动到区域',
            no_area: '无区域',
        },

        canvas: {
            all_tables_hidden: '所有表格已隐藏',
            show_all_tables: '显示全部',
        },

        snap_to_grid_tooltip: '对齐到网格（按住 {{key}}）',

        tool_tips: {
            double_click_to_edit: '双击编辑',
        },

        language_select: {
            change_language: '语言',
        },

        on: '开启',
        off: '关闭',
    },
};

export const zh_CNMetadata: LanguageMetadata = {
    name: 'Chinese (Simplified)',
    nativeName: '简体中文',
    code: 'zh_CN',
};
