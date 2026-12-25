import type { LanguageMetadata, LanguageTranslation } from '../types';

export const id_ID: LanguageTranslation = {
    translation: {
        top_bar: {
            new_diagram: 'Baru',
            browse: 'Buka',
        },
        menu: {
            actions: {
                new: 'Baru...',
                browse: 'Semua database...',
                save: 'Simpan',
                import: 'Impor Database',
                export_sql: 'Ekspor SQL',
                delete_diagram: 'Hapus',
            },
            edit: {
                edit: 'Ubah',
                undo: 'Undo',
                redo: 'Redo',
                clear: 'Bersihkan',
            },
            view: {
                view: 'Tampilan',
                show_cardinality: 'Tampilkan Kardinalitas',
                show_field_attributes: 'Tampilkan Atribut Kolom',
                zoom_on_scroll: 'Perbesar saat Scroll',
                show_views: 'Tampilan Database',
                theme: 'Tema',
                // TODO: Translate
                show_minimap: 'Show Mini Map',
            },
            help: {
                help: 'Bantuan',
            },
        },

        delete_diagram_alert: {
            title: 'Hapus Diagram',
            description:
                'Tindakan ini tidak dapat dibatalkan. Diagram akan dihapus secara permanen.',
            cancel: 'Batal',
            delete: 'Hapus',
        },

        clear_diagram_alert: {
            title: 'Bersihkan Diagram',
            description:
                'Tindakan ini tidak dapat dibatalkan. Semua data di diagram akan dihapus secara permanen.',
            cancel: 'Batal',
            clear: 'Bersihkan',
        },

        reorder_diagram_alert: {
            title: 'Atur Otomatis Diagram',
            description:
                'Tindakan ini akan mengatur ulang semua tabel di diagram. Apakah Anda ingin melanjutkan?',
            reorder: 'Atur Otomatis',
            cancel: 'Batal',
        },

        copy_to_clipboard_toast: {
            unsupported: {
                title: 'Gagal menyalin',
                description: 'Clipboard tidak didukung',
            },
            failed: {
                title: 'Gagal menyalin',
                description: 'Ada yang salah. Silakan coba lagi.',
            },
        },

        theme: {
            system: 'Sistem',
            light: 'Terang',
            dark: 'Gelap',
        },

        last_saved: 'Terakhir disimpan',
        loading_diagram: 'Memuat diagram...',
        select_all: 'Pilih Semua',
        clear: 'Bersihkan',
        show_more: 'Tampilkan Lebih Banyak',
        show_less: 'Tampilkan Lebih Sedikit',
        copy_to_clipboard: 'Salin ke Clipboard',
        copied: 'Tersalin!',

        side_panel: {
            tables_section: {
                tables: 'Tabel',
                add_table: 'Tambah Tabel',
                add_view: 'Tambah Tampilan',
                collapse: 'Lipat Semua',
                all_hidden: 'Semua tabel tersembunyi',
                show_all: 'Tampilkan semua',

                table: {
                    fields: 'Kolom',
                    nullable: 'Bisa Kosong?',
                    primary_key: 'Kunci Utama',
                    indexes: 'Indeks',
                    check_constraints: 'Batasan Pemeriksaan',
                    comments: 'Komentar',
                    no_comments: 'Tidak ada komentar',
                    add_field: 'Tambah Kolom',
                    add_index: 'Tambah Indeks',
                    add_check: 'Tambah Pemeriksaan',
                    index_select_fields: 'Pilih kolom',
                    no_types_found: 'Tidak ada tipe yang ditemukan',
                    field_name: 'Nama',
                    field_type: 'Tipe',
                    field_actions: {
                        title: 'Atribut Kolom',
                        unique: 'Unik',
                        auto_increment: 'Kenaikan Otomatis',
                        comments: 'Komentar',
                        no_comments: 'Tidak ada komentar',
                        delete_field: 'Hapus Kolom',
                        // TODO: Translate
                        default_value: 'Default Value',
                        no_default: 'No default',
                        // TODO: Translate
                        character_length: 'Max Length',
                        precision: 'Presisi',
                        scale: 'Skala',
                    },
                    index_actions: {
                        title: 'Atribut Indeks',
                        name: 'Nama',
                        unique: 'Unik',
                        index_type: 'Tipe Indeks',
                        delete_index: 'Hapus Indeks',
                    },
                    check_constraint_actions: {
                        expression: 'Ekspresi',
                        delete: 'Hapus Batasan',
                    },
                    table_actions: {
                        change_schema: 'Ubah Skema',
                        add_field: 'Tambah Kolom',
                        add_index: 'Tambah Indeks',
                        duplicate_table: 'Duplikat Tabel',
                        delete_table: 'Hapus Tabel',
                    },
                },
                empty_state: {
                    title: 'Tidak ada tabel',
                },
            },
            refs_section: {
                add_relationship: 'Tambah Hubungan',
                relationships: 'Hubungan',
                dependencies: 'Dependensi',
                relationship: {
                    cardinality: 'Kardinalitas',
                    delete_relationship: 'Hapus',
                    switch_tables: 'Tukar Tabel',
                },
                dependency: {
                    delete_dependency: 'Hapus',
                },
                empty_state: {
                    title: 'Tidak ada hubungan',
                },
            },

            areas_section: {
                add_area: 'Tambah Area',

                area: {
                    area_actions: {
                        delete_area: 'Hapus Area',
                    },
                },
                empty_state: {
                    title: 'Tidak ada area',
                },
            },

            visuals_section: {
                tabs: {
                    areas: 'Area',
                    notes: 'Catatan',
                },
            },

            notes_section: {
                add_note: 'Tambah Catatan',
                empty_state: {
                    title: 'Tidak Ada Catatan',
                },
                note: {
                    empty_note: 'Catatan kosong',
                    note_actions: {
                        edit_content: 'Edit Konten',
                        delete_note: 'Hapus Catatan',
                    },
                },
            },

            custom_types_section: {
                custom_types: 'Tipe Kustom',
                new_type: 'Tipe Baru',
                empty_state: {
                    title: 'Tidak ada tipe kustom',
                },
                custom_type: {
                    kind: 'Jenis',
                    enum_values: 'Nilai Enum',
                    composite_fields: 'Field',
                    no_fields: 'Tidak ada field yang ditentukan',
                    no_values: 'Tidak ada nilai enum yang ditentukan',
                    field_name_placeholder: 'Nama field',
                    field_type_placeholder: 'Pilih tipe',
                    add_field: 'Tambah Field',
                    custom_type_actions: {
                        highlight_fields: 'Sorot Field',
                        clear_field_highlight: 'Hapus Sorotan',
                    },
                    delete_custom_type: 'Hapus Tipe',
                },
            },
        },

        toolbar: {
            zoom_in: 'Perbesar',
            zoom_out: 'Perkecil',
            show_all: 'Tampilkan Semua',
            undo: 'Undo',
            redo: 'Redo',
            reorder_diagram: 'Atur Otomatis Diagram',
            custom_type_highlight_tooltip:
                'Highlighting "{{typeName}}" - Click to clear',
            highlight_overlapping_tables: 'Sorot Tabel yang Tumpang Tindih',
        },

        new_diagram_dialog: {
            database_selection: {
                title: 'Apakah Database Anda?',
                description:
                    'Setiap database memiliki fitur dan kemampuan unik.',
            },

            import_database: {
                title: 'Impor Database Anda',
                database_edition: 'Edisi Database:',
                step_1: 'Jalankan skrip ini di database Anda:',
                step_2: 'Tempel hasil skrip di sini →',
                ssms_instructions: {
                    button_text: 'Instruksi SSMS',
                    title: 'Instruksi',
                    step_1: 'Pergi ke Alat > Opsi > Hasil Kueri > SQL Server.',
                    step_2: 'Jika Anda menggunakan "Hasil ke Grid," ubah Jumlah Karakter yang Diterima untuk Data Non-XML (disetel ke 9999999).',
                },
                status: {
                    ready: 'Siap diimpor',
                    tables: 'Tabel: {{number}}',
                    columns: 'Kolom: {{number}}',
                    relationships: 'Hubungan: {{number}}',
                    views: 'Tampilan: {{number}}',
                    warnings: 'Peringatan: {{number}}',
                },
                query_problem: {
                    cut_off:
                        'Hasilnya tidak lengkap: terputus di tengah. Banyak alat database memendekkan nilai yang panjang. Naikkan batas itu atau simpan hasilnya ke file, lalu tempel seluruhnya.',
                    no_tables:
                        'Hasilnya tidak berisi tabel. Kueri membaca database yang sedang terhubung: pilih database yang berisi tabel Anda, lalu jalankan lagi.',
                    is_query:
                        'Ini kuerinya, bukan hasilnya. Jalankan di database Anda, lalu tempel yang dikembalikannya.',
                    other_method:
                        'Ini bukan hasil kueri. Pilih "{{method}}" untuk mengimpornya.',
                    other_database:
                        'Hasil ini berasal dari {{found}}, tetapi yang dipilih adalah {{expected}}. Jalankan kueri yang ditampilkan di sini di {{expected}}, atau buat diagram baru untuk {{found}}.',
                    not_a_result:
                        'Ini bukan hasil kueri. Jalankan kueri yang ditampilkan di sini dan tempel semua yang dikembalikannya.',
                },
                other_script:
                    'Ini tampaknya skrip untuk {{found}}, tetapi yang dipilih adalah {{expected}}, sehingga sebagian bisa salah dibaca. Buat diagram baru untuk {{found}} untuk mengimpornya.',
                open_file: 'Buka File',
                file_too_large:
                    'File ini lebih besar dari {{max}} MB. Ekspor database tanpa datanya, lalu buka file tersebut.',
                import_failed: 'Impor gagal. Periksa skrip dan coba lagi.',
            },
            select_tables: {
                title: 'Pilih Tabel untuk Diimpor',
                limit: 'Paling banyak {{max}} dapat diimpor sekaligus.',
                search: 'Cari berdasarkan nama',
                all_tables: 'Semua tabel: {{number}}',
                all_views: 'Semua tampilan: {{number}}',
                selected: 'Dipilih: {{number}}',
                no_results: 'Tidak ada yang cocok dengan "{{search}}".',
            },
            import_from_file: 'Impor dari file',
            back: 'Kembali',
            empty_diagram: 'Database Kosong',
            import: 'Impor',
        },

        open_diagram_dialog: {
            title: 'Buka Database',
            description: 'Pilih diagram untuk dibuka dari daftar di bawah.',
            table_columns: {
                name: 'Name',
                last_modified: 'Terakhir diubah',
                tables_count: 'Tabel',
            },
            cancel: 'Batal',
            open: 'Buka',
            new_database: 'Database Baru',

            diagram_actions: {
                open: 'Buka',
                duplicate: 'Duplikat',
                delete: 'Hapus',
            },
        },

        create_relationship_dialog: {
            title: 'Buat Hubungan',
            primary_table: 'Tabel Primer',
            primary_field: 'Kolom Primer',
            referenced_table: 'Tabel Referensi',
            referenced_field: 'Kolom Referensi',
            primary_table_placeholder: 'Pilih tabel',
            primary_field_placeholder: 'Pilih kolom',
            referenced_table_placeholder: 'Pilih tabel',
            referenced_field_placeholder: 'Pilih kolom',
            no_tables_found: 'Tidak ada tabel yang ditemukan',
            no_fields_found: 'Tidak ada kolom yang ditemukan',
            create: 'Buat',
            cancel: 'Batal',
        },

        import_database_dialog: {
            title: 'Impor ke Diagram Saat Ini',
        },

        export_image_dialog: {
            title: 'Ekspor Gambar',
            description: 'Pilih faktor skala untuk ekspor:',
            scale_1x: '1x (Kualitas Rendah)',
            scale_2x: '2x (Kualitas Normal)',
            scale_4x: '4x (Kualitas Terbaik)',
            cancel: 'Batal',
            export: 'Ekspor',
            // TODO: Translate
            advanced_options: 'Advanced Options',
            pattern: 'Include background pattern',
            pattern_description: 'Add subtle grid pattern to background.',
            transparent: 'Transparent background',
            transparent_description: 'Remove background color from image.',
            large_svg_warning: 'Large diagram: SVG export may take a while.',
        },

        new_table_schema_dialog: {
            title: 'Pilih Skema',
            description:
                'Skema yang sedang ditampilkan. Pilih salah satu untuk tabel baru.',
            cancel: 'Batal',
            confirm: 'Konfirmasi',
        },

        update_table_schema_dialog: {
            title: 'Ubah Skema',
            description: 'Perbarui skema tabel "{{tableName}}"',
            cancel: 'Batal',
            confirm: 'Ubah',
        },

        create_table_schema_dialog: {
            title: 'Buat Skema Baru',
            description:
                'Belum ada skema yang tersedia. Buat skema pertama Anda untuk mengatur tabel-tabel Anda.',
            create: 'Buat',
            cancel: 'Batal',
        },

        import_diagram_dialog: {
            title: 'Impor Diagram',
            description: 'Tempel diagram JSON di bawah:',
            cancel: 'Batal',
            import: 'Impor',
            error: {
                title: 'Error impor diagram',
                description:
                    'JSON diagram tidak valid. Periksa JSON dan coba lagi.',
            },
        },
        // TODO: Translate
        import_dbml_dialog: {
            error: {
                description: 'Failed to parse DBML. Please check the syntax.',
            },
        },

        relationship_type: {
            one_to_one: 'Satu ke Satu',
            one_to_many: 'Satu ke Banyak',
            many_to_one: 'Banyak ke Satu',
            many_to_many: 'Banyak ke Banyak',
        },

        canvas_context_menu: {
            new_table: 'Tabel Baru',
            new_view: 'Tampilan Baru',
            new_relationship: 'Hubungan Baru',
            // TODO: Translate
            new_area: 'Area Baru',
            new_note: 'Catatan Baru',
        },

        table_node_context_menu: {
            edit_table: 'Ubah Tabel',
            add_relationship: 'Add Relationship', // TODO: Translate
            move_to_area: 'Pindahkan ke Area',
            no_area: 'Tanpa Area',
        },

        canvas: {
            all_tables_hidden: 'Semua tabel tersembunyi',
            show_all_tables: 'Tampilkan semua',
        },

        snap_to_grid_tooltip: 'Snap ke Kisi (Tahan {{key}})',

        tool_tips: {
            double_click_to_edit: 'Klik ganda untuk mengedit',
        },

        language_select: {
            change_language: 'Bahasa',
        },

        on: 'Aktif',
        off: 'Nonaktif',
    },
};

export const id_IDMetadata: LanguageMetadata = {
    name: 'Indonesian',
    nativeName: 'Indonesia',
    code: 'id_ID',
};
