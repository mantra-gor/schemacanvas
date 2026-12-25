import type { LanguageMetadata, LanguageTranslation } from '../types';

export const ar: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'جديد',
            browse: 'فتح',
        },
        menu: {
            actions: {
                new: 'جديد...',
                browse: 'جميع قواعد البيانات...',
                save: 'حفظ',
                import: 'استيراد قاعدة بيانات',
                export_sql: 'SQL تصدير',
                delete_diagram: 'حذف',
            },
            edit: {
                edit: 'تحرير',
                undo: 'تراجع',
                redo: 'إعادة',
                clear: 'مسح',
            },
            view: {
                view: 'عرض',
                show_cardinality: 'إظهار الكاردينالية',
                show_field_attributes: 'إظهار خصائص الحقل',
                zoom_on_scroll: 'تكبير/تصغير عند التمرير',
                show_views: 'عروض قاعدة البيانات',
                theme: 'المظهر',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: 'مساعدة',
            },
        },

        delete_diagram_alert: {
            title: 'حذف المخطط',
            description:
                '.لا يمكن التراجع عن هذا الإجراء. سيتم حذف الرسم البياني بشكل دائم',
            cancel: 'إلغاء',
            delete: 'حذف',
        },

        clear_diagram_alert: {
            title: 'مسح الرسم البياني',
            description:
                '.لا يمكن التراجع عن هذا الاجراء. سيتم حذف جميع البيانات في الرسم البياني بشكل دائم',
            cancel: 'إلغاء',
            clear: 'مسح',
        },

        reorder_diagram_alert: {
            title: 'ترتيب تلقائي للرسم البياني',
            description:
                'هذا الإجراء سيقوم بإعادة ترتيب الجداول في المخطط بشكل تلقائي. هل تريد المتابعة؟',
            reorder: 'ترتيب تلقائي',
            cancel: 'إلغاء',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'فشل النسخ',
                description: '.الحافظة غير مدعومة',
            },
            failed: {
                title: 'فشل النسخ',
                description: 'حدث خطأ أثناء النسخ. حاول مجدداً',
            },
        },

        theme: {
            system: 'النظام',
            light: 'فاتح',
            dark: 'داكن',
        },

        last_saved: 'آخر حفظ',
        loading_diagram: '...جارِ تحميل الرسم البياني',
        select_all: 'تحديد الكل',
        clear: 'مسح',
        show_more: 'عرض المزيد',
        show_less: 'عرض أقل',
        copy_to_clipboard: 'نسخ إلى الحافظة',
        copied: '!تم النسخ',

        side_panel: {
            tables_section: {
                tables: 'الجداول',
                add_table: 'إضافة جدول',
                add_view: 'إضافة عرض',
                collapse: 'طي الكل',
                all_hidden: 'جميع الجداول مخفية',
                show_all: 'عرض الكل',

                table: {
                    fields: 'الحقول',
                    nullable: 'يمكن ان يكون فارغاً؟',
                    primary_key: 'المفتاح الأساسي',
                    indexes: 'الفهارس',
                    check_constraints: 'قيود التحقق',
                    comments: 'تعليقات',
                    no_comments: 'لا توجد تعليقات',
                    add_field: 'إضافة حقل',
                    add_index: 'إضافة فهرس',
                    add_check: 'إضافة تحقق',
                    index_select_fields: 'حدد الحقول',
                    no_types_found: 'لا يوجد أنواع',
                    field_name: 'الإسم',
                    field_type: 'النوع',
                    field_actions: {
                        title: 'خصائص الحقل',
                        unique: 'فريد',
                        auto_increment: 'زيادة تلقائية',
                        comments: 'تعليقات',
                        no_comments: 'لا يوجد تعليقات',
                        delete_field: 'حذف الحقل',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'الدقة',
                        scale: 'النطاق',
                        default_value: 'Default Value',
                        no_default: 'No default',
                    },
                    index_actions: {
                        title: 'خصائص الفهرس',
                        name: 'الإسم',
                        unique: 'فريد',
                        index_type: 'نوع الفهرس',
                        delete_index: 'حذف الفهرس',
                    },
                    check_constraint_actions: {
                        expression: 'التعبير',
                        delete: 'حذف قيد التحقق',
                    },
                    table_actions: {
                        change_schema: 'تغيير المخطط',
                        add_field: 'إضافة حقل',
                        add_index: 'إضافة فهرس',
                        duplicate_table: 'نسخ الجدول',
                        delete_table: 'حذف الجدول',
                    },
                },
                empty_state: {
                    title: 'لا توجد جداول',
                },
            },
            refs_section: {
                add_relationship: 'إضافة علاقة',
                relationships: 'العلاقات',
                dependencies: 'الاعتمادات',
                relationship: {
                    cardinality: 'الكاردينالية',
                    delete_relationship: 'حذف',
                    switch_tables: 'تبديل الجداول',
                },
                dependency: {
                    delete_dependency: 'حذف',
                },
                empty_state: {
                    title: 'لا توجد علاقات',
                },
            },

            areas_section: {
                add_area: 'إضافة منطقة',

                area: {
                    area_actions: {
                        delete_area: 'حذف المنطقة',
                    },
                },
                empty_state: {
                    title: 'لا توجد مناطق',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'المناطق',
                    notes: 'ملاحظات',
                },
            },

            notes_section: {
                add_note: 'إضافة ملاحظة',
                empty_state: {
                    title: 'لا توجد ملاحظات',
                },
                note: {
                    empty_note: 'ملاحظة فارغة',
                    note_actions: {
                        edit_content: 'تحرير المحتوى',
                        delete_note: 'حذف الملاحظة',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'الأنواع المخصصة',
                new_type: 'نوع جديد',
                empty_state: {
                    title: 'لا توجد أنواع مخصصة',
                },
                custom_type: {
                    kind: 'النوع',
                    enum_values: 'قيم التعداد',
                    composite_fields: 'الحقول',
                    no_fields: 'لم يتم تحديد حقول',
                    no_values: 'لم يتم تحديد قيم التعداد',
                    field_name_placeholder: 'اسم الحقل',
                    field_type_placeholder: 'اختر النوع',
                    add_field: 'إضافة حقل',
                    custom_type_actions: {
                        highlight_fields: 'تمييز الحقول',
                        clear_field_highlight: 'إزالة التمييز',
                    },
                    delete_custom_type: 'حذف النوع',
                },
            },
        },

        toolbar: {
            zoom_in: 'تكبير',
            zoom_out: 'تصغير',
            show_all: 'عرض الكل',
            undo: 'تراجع',
            redo: 'إعادة',
            reorder_diagram: 'ترتيب تلقائي للرسم البياني',
            highlight_overlapping_tables: 'تمييز الجداول المتداخلة',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'ما هو نوع قاعدة البيانات الخاصة بك؟',
                description:
                    'تتمتع كل قاعدة بيانات بمميزاتها وقدراتها الفريدة.',
            },

            import_database: {
                title: 'إسترد قاعدة بياناتك',
                database_edition: ':إصدار قاعدة البيانات',
                step_1: ':قم بتشغيل هذا البرنامج النصي في قاعدة بياناتك',
                step_2: ':إلصق نتيجة البرنامج النصي هنا →',
                ssms_instructions: {
                    button_text: 'SSMS تعليمات',
                    title: 'تعليمات',
                    step_1: 'SQL SERVER < انتقل إلى الأدوات > الخيارات > نتائح الاستعلام',
                    step_2: '(اضبطها على 9999999) XML اذا كنت تستخدم "نتائج إلى الشبكة"، قم بتغيير الحد الاقصى للاحرف المستردة للبيانات غير',
                },
                status: {
                    ready: 'جاهز للاستيراد',
                    tables: 'الجداول: {{number}}',
                    columns: 'الأعمدة: {{number}}',
                    relationships: 'العلاقات: {{number}}',
                    views: 'العروض: {{number}}',
                    warnings: 'التحذيرات: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'النتيجة غير مكتملة: فهي تنقطع في المنتصف. تختصر كثير من أدوات قواعد البيانات القيم الطويلة. ارفع هذا الحد أو احفظ النتيجة في ملف، ثم الصقها كاملة.',
                    no_tables:
                        'لا تحتوي النتيجة على أي جداول. يقرأ الاستعلام قاعدة البيانات التي تتصل بها: اختر القاعدة التي تضم جداولك وشغّله مرة أخرى.',
                    is_query:
                        'هذا هو الاستعلام نفسه وليس نتيجته. شغّله في قاعدة بياناتك ثم الصق ما يُرجعه.',
                    other_method:
                        'هذه ليست نتيجة الاستعلام. اختر "{{method}}" لاستيراد هذا النص.',
                    other_database:
                        'هذه النتيجة من {{found}}، لكن قاعدة البيانات المحددة هي {{expected}}. شغّل الاستعلام المعروض هنا في {{expected}}، أو أنشئ رسمًا بيانيًا جديدًا لـ {{found}}.',
                    not_a_result:
                        'هذه ليست نتيجة الاستعلام. شغّل الاستعلام المعروض هنا والصق كل ما يُرجعه.',
                },
                other_script:
                    'يبدو أن هذا البرنامج النصي مكتوب لـ {{found}}، لكن قاعدة البيانات المحددة هي {{expected}}، لذلك قد تُقرأ أجزاء منه بشكل خاطئ. أنشئ رسمًا بيانيًا جديدًا لـ {{found}} لاستيراده.',
                open_file: 'فتح ملف',
                file_too_large:
                    'هذا الملف أكبر من {{max}} ميغابايت. صدّر قاعدة البيانات بدون بياناتها وافتح ذلك الملف.',
                import_failed:
                    'فشل الاستيراد. تحقق من البرنامج النصي وحاول مرة أخرى.',
            },
            select_tables: {
                title: 'اختر الجداول المراد استيرادها',
                limit: 'يمكن استيراد {{max}} كحد أقصى في المرة الواحدة.',
                search: 'البحث بالاسم',
                all_tables: 'كل الجداول: {{number}}',
                all_views: 'كل العروض: {{number}}',
                selected: 'المحدد: {{number}}',
                no_results: 'لا شيء يطابق "{{search}}".',
            },
            import_from_file: 'استيراد من ملف',
            back: 'رجوع',
            empty_diagram: 'قاعدة بيانات فارغة',
            import: 'استيراد',
        },

        open_diagram_dialog: {
            title: 'فتح قاعدة بيانات',
            description: 'اختر مخططًا لفتحه من القائمة ادناه',
            table_columns: {
                name: 'الإسم',
                last_modified: 'آخر تعديل',
                tables_count: 'الجداول',
            },
            cancel: 'إلغاء',
            open: 'فتح',
            new_database: 'قاعدة بيانات جديدة',

            diagram_actions: {
                open: 'فتح',
                duplicate: 'تكرار',
                delete: 'حذف',
            },
        },

        create_relationship_dialog: {
            title: 'إنشاء علاقة',
            primary_table: 'الجدول الأساسي',
            primary_field: 'الحقل الأساسي',
            referenced_table: 'الجدول المرتبط',
            referenced_field: 'الحقل المرتبط',
            primary_table_placeholder: 'حدد الجدول',
            primary_field_placeholder: 'حدد الحقل',
            referenced_table_placeholder: 'حدد الجدول',
            referenced_field_placeholder: 'حدد الحقل',
            no_tables_found: 'لم يتم العثور على جداول',
            no_fields_found: 'لم يتم العثور على حقول',
            create: 'إنشاء',
            cancel: 'إلغاء',
        },

        import_database_dialog: {
            title: 'استيراد إلى المخطط الحالي',
        },

        export_image_dialog: {
            title: 'تصدير الصورة',
            description: ':اختر عامل المقياس للتصدير',
            scale_1x: '1x (جودة منخفضة)',
            scale_2x: '2x (جودة عادية)',
            scale_4x: '4x (أفضل جودة)',
            cancel: 'إلغاء',
            export: 'تصدير',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'اختر مخططاً',
            description:
                '.يتم حالياً عرض مخططات متعددة. اختر واحداً للجدول الجديد',
            cancel: 'إلغاء',
            confirm: 'تأكيد',
        },

        update_table_schema_dialog: {
            title: 'تغيير المخطط',
            description: '"{{tableName}}" تحديث مخطط الجدول',
            cancel: 'إلغاء',
            confirm: 'تغيير',
        },
        create_table_schema_dialog: {
            title: 'إنشاء مخطط جديد',
            description:
                'لا توجد مخططات حتى الآن. قم بإنشاء أول مخطط لتنظيم جداولك.',
            create: 'إنشاء',
            cancel: 'إلغاء',
        },

        import_diagram_dialog: {
            title: 'استيراد الرسم البياني',
            description: ':للرسم البياني ادناه JSON قم بلصق',
            cancel: 'إلغاء',
            import: 'استيراد',
            error: {
                title: 'حدث خطأ أثناء الاستيراد',
                description:
                    'ملف JSON الخاص بالرسم البياني غير صالح. يرجى التحقق منه والمحاولة مرة أخرى.',
            },
        },
        import_dbml_dialog: {
            error: {
                description: 'Failed to parse DBML. Please check the syntax.',
            },
        },
        relationship_type: {
            one_to_one: 'واحد إلى واحد',
            one_to_many: 'واحد إلى متعدد',
            many_to_one: 'متعدد إلى واحد',
            many_to_many: 'متعدد إلى متعدد',
        },

        canvas_context_menu: {
            new_table: 'جدول جديد',
            new_view: 'عرض جديد',
            new_relationship: 'علاقة جديدة',
            // TODO: Translate
            new_area: 'منطقة جديدة',
            new_note: 'ملاحظة جديدة',
        },

        table_node_context_menu: {
            edit_table: 'تعديل الجدول',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'نقل إلى منطقة',
            no_area: 'بدون منطقة',
        },

        canvas: {
            all_tables_hidden: 'جميع الجداول مخفية',
            show_all_tables: 'عرض الكل',
        },

        snap_to_grid_tooltip: '({{key}} مغنظة الشبكة (اضغط مع الاستمرار على',

        tool_tips: {
            double_click_to_edit: 'انقر مرتين للتعديل',
        },

        language_select: {
            change_language: 'اللغة',
        },
        on: 'تشغيل',
        off: 'إيقاف',
    },
};

export const arMetadata: LanguageMetadata = {
    name: 'Arabic',
    nativeName: 'العربية',
    code: 'ar',
};
