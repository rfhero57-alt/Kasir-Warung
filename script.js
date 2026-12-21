//======================================================
// 1. KONFIGURASI & VARIABEL GLOBAL
//======================================================

const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbzYDxO4Rzs6Q9cms0rzfRXQoSkgy2Rk9zeeREDQn5YzGHtmHVUoK7ZFDdnm3Gi05DMt/exec";
                    
let daftarItem = [];
let dataBarang = [];
let total = 0;
let sudahDibayar = false;
let kasir = "";

// Sinkronisasi Data dari Cloud
let nomorTransaksi = 1; 
let riwayatTransaksi = []; 
let grafikLaporan = null; // Variabel grafik
let favoritBarang = [];
let catatanUtang = [];
let transaksiDibatalkan = [];
let kodeBarangTerhapus = [];

//======================================================
// 2. INISIALISASI SAAT APLIKASI DIBUKA
//======================================================

window.onload = function () {
    tampilkanTanggal();
    ambilNamaKasir();
    muatFavoritBarang();
    muatCatatanUtang();
    muatTransaksiDibatalkan();
    muatKodeBarangTerhapus();
    pasangShortcutKasir();
    // Tarik data terbaru dari Server di latar belakang
    ambilBarangDariSheet();
    ambilRiwayatDariSheet();
    ambilUtangDariSheet();
    // ⚡ Memuat Cache Barang agar langsung tampil (Instan)
    let cacheBarang = localStorage.getItem("cacheDataBarang");
    if (cacheBarang) {
        dataBarang = filterBarangTerhapus(JSON.parse(cacheBarang));
        isiDropdownDanTabel(dataBarang);
    }
    
    // ⚡ Memuat Cache Riwayat agar Dashboard langsung tampil (Instan)
    let cacheRiwayat = localStorage.getItem("cacheDataRiwayat");
    if (cacheRiwayat) {
        riwayatTransaksi = JSON.parse(cacheRiwayat);
        nomorTransaksi = riwayatTransaksi.length + 1;
        let elNomor = document.getElementById("nomorTransaksi");
        if(elNomor) elNomor.innerHTML = "Transaksi #" + nomorTransaksi;
        
        tampilkanRiwayat();
        tampilkanRekapHariIni();
        updateDashboard();
    }
    
    // Tarik data terbaru dari Server di latar belakang
    ambilBarangDariSheet();
    ambilRiwayatDariSheet();
};

//======================================================
// 3. NAVIGASI MENU
//======================================================

//======================================================
// 3. NAVIGASI MENU
//======================================================

function bukaMenu(menu) {
    // Sembunyikan semua menu terlebih dahulu
    let dashboard = document.getElementById("menuDashboard");
    if(dashboard) dashboard.style.display = "none";
    
    document.getElementById("menuKasir").style.display = "none";
    document.getElementById("menuBarang").style.display = "none";
    document.getElementById("menuLaporan").style.display = "none";
    document.getElementById("menuPengaturan").style.display = "none";

    // 🔌 SAKLAR OFF: Matikan kamera scanner jika kasir keluar dari Menu Kasir
    if (menu !== "kasir" && scannerKamera) {
        scannerKamera.clear().catch(err => console.log("Scanner dinonaktifkan."));
    }

    // Tampilkan menu yang dipilih
    if (menu == "dashboard") {
        if(dashboard) dashboard.style.display = "block";
        updateDashboard();
    }
    else if (menu == "kasir") {
        document.getElementById("menuKasir").style.display = "block";
        // 🔌 SAKLAR ON: Otomatis nyalakan kamera saat masuk menu kasir
       //setTimeout(nyalakanScannerKamera, 100);
    }
    else if (menu == "barang") {
        document.getElementById("menuBarang").style.display = "block";
        tampilkanDataBarang();
    }
    else if (menu == "laporan") {
        document.getElementById("menuLaporan").style.display = "block";
        inisialisasiLaporan();
    }
    else if (menu == "pengaturan") {
        document.getElementById("menuPengaturan").style.display = "block";
        muatPengaturanToko(); 
        renderDaftarUtang();
    }
} // <-- Sekarang kurung penutup sudah pas dan rapi

//======================================================
// 5. TRANSAKSI KASIR
//======================================================

function simpanNamaKasir() {
    let namaKasir = document.getElementById("namaKasir").value;
    localStorage.setItem("namaKasir", namaKasir);
}

function ambilNamaKasir() {
    let namaKasir = localStorage.getItem("namaKasir");
    if (namaKasir !== null) {
        document.getElementById("namaKasir").value = namaKasir;
    }
}

function transaksiBaru() {
    daftarItem = [];
    total = 0;
    sudahDibayar = false;

    nomorTransaksi = riwayatTransaksi.length + 1;
    tampilkanTanggal();

    let elNomor = document.getElementById("nomorTransaksi");
    if(elNomor) elNomor.innerHTML = "Transaksi #" + nomorTransaksi;

    document.getElementById("tombolBayar").disabled = false;
    document.getElementById("tombolBayar").innerHTML = "Bayar";
    document.getElementById("tombolPrint").disabled = true;
    document.getElementById("tombolTambahBarang").disabled = false;

    document.getElementById("daftarBelanja").innerHTML = "";
    document.getElementById("totalBelanja").innerHTML = "Total Belanja: Rp 0";
    document.getElementById("uangBayar").value = "";
    document.getElementById("hasilKembalian").innerHTML = "Kembalian: Rp 0";
    document.getElementById("struk").innerHTML = "Belum ada struk.";
    if (document.getElementById("metodePembayaran")) document.getElementById("metodePembayaran").value = "tunai";
    ubahMetodePembayaran();

    kosongkanInputBarang();
    bukaInputTransaksi();
    tampilkanDaftarBelanja();
    updateTotalBelanja();
}

function updateTotalBelanja() {
    document.getElementById("totalBelanja").innerHTML = "Total Belanja: " + formatRupiah(total);
}

function tampilkanDaftarBelanja() {
    let tempat = document.getElementById("daftarBelanja");
    tempat.innerHTML = "";

    daftarItem.forEach(function(item, index) {
        let sisaStok = "-";
        if (item.stok !== "" && item.stok !== undefined) {
            sisaStok = Number(item.stok) - Number(item.jumlah);
        }

        let statusStok = "";
        if (sisaStok !== "-") {
            if (sisaStok < 0) statusStok = " <span style='color:#c54a38; font-weight:bold;'>🔴 Perlu Restok</span>";
            else if (sisaStok <= 5) statusStok = " <span style='color:#d69a2d; font-weight:bold;'>🟡 Hampir Habis</span>";
            else statusStok = " <span style='color:#146b5c;'>🟢</span>";
        }

        let teksLaba = (item.modal > 0) ? formatRupiah(item.laba) : "<span style='color:var(--red); font-size:12px;'>Modal belum diatur</span>";

        tempat.innerHTML +=
            "<div class='item-belanja'>" +
            "<strong>" + item.nama + "</strong><br>" +
            item.jumlah + " x " + formatRupiah(item.harga) +
            " = <strong>" + formatRupiah(item.subtotal) + "</strong>" +
            "<br>" +
            "Sisa Stok: " + sisaStok + statusStok +
            "<br>" +
            "Laba: " + teksLaba +
            "<br>" +
            "<button class='tombol-item' onclick='kurangiItem(" + index + ")'>-</button>" +
            "<button class='tombol-item' onclick='tambahItem(" + index + ")'>+</button>" +
            "<button class='tombol-hapus' onclick='hapusItem(" + index + ")'>Hapus</button>" +
            "</div>";
    });
}

function hitungUlangTotal() {
    total = 0;
    daftarItem.forEach(function(item) {
        total += item.subtotal;
    });
}

function kurangiItem(index) {
    if (daftarItem[index].jumlah <= 1) {
        hapusItem(index);
        return;
    }
    daftarItem[index].jumlah--;
    daftarItem[index].subtotal = daftarItem[index].harga * daftarItem[index].jumlah;
    daftarItem[index].laba = (daftarItem[index].modal > 0) ? (daftarItem[index].harga - daftarItem[index].modal) * daftarItem[index].jumlah : 0;

    hitungUlangTotal();
    tampilkanDaftarBelanja();
    updateTotalBelanja();
}

function tambahItem(index) {
    let item = daftarItem[index];
    if (item.stok !== "" && item.stok !== undefined && item.jumlah + 1 > Number(item.stok)) {
        alert("Stok tidak mencukupi. Sisa stok: " + item.stok);
        return;
    }

    item.jumlah++;
    item.subtotal = item.harga * item.jumlah;
    item.laba = (item.modal > 0) ? (item.harga - item.modal) * item.jumlah : 0;

    hitungUlangTotal();
    tampilkanDaftarBelanja();
    updateTotalBelanja();
}

function hapusItem(index) {
    daftarItem.splice(index, 1);
    hitungUlangTotal();
    tampilkanDaftarBelanja();
    updateTotalBelanja();
}

function kunciInputTransaksi() {
    document.getElementById("pilihBarang").disabled = true;
    document.getElementById("namaBarang").disabled = true;
    document.getElementById("hargaBarang").disabled = true;
    document.getElementById("stokBarang").disabled = true;
    document.getElementById("jumlahBeli").disabled = true;
    document.getElementById("uangBayar").disabled = true;
}

function bukaInputTransaksi() {
    document.getElementById("pilihBarang").disabled = false;
    document.getElementById("namaBarang").disabled = false;
    document.getElementById("hargaBarang").disabled = false;
    document.getElementById("stokBarang").disabled = false;
    document.getElementById("jumlahBeli").disabled = false;
    document.getElementById("uangBayar").disabled = false;
}

function kosongkanInputBarang() {
    let pilihBarang = document.getElementById("pilihBarang");
    if(pilihBarang) pilihBarang.value = "";
    document.getElementById("namaBarang").value = "";
    document.getElementById("hargaBarang").value = "";
    document.getElementById("jumlahBeli").value = "";
    document.getElementById("stokBarang").value = "";
    if(document.getElementById("tambahStokBarang")) document.getElementById("tambahStokBarang").value = "";
    
    let inputNama = document.getElementById("namaBarang");
    inputNama.removeAttribute("data-kode");
    inputNama.removeAttribute("data-kategori");
    inputNama.removeAttribute("data-modal");
}

function tambahBarang() {
    if (sudahDibayar) {
        alert("Transaksi sudah dibayar. Klik Transaksi Baru untuk mulai.");
        return;
    }

    let nama = document.getElementById("namaBarang").value.trim();
    let harga = Number(document.getElementById("hargaBarang").value);
    let jumlah = Number(document.getElementById("jumlahBeli").value);
    let stok = document.getElementById("stokBarang").value;
    let kode = document.getElementById("namaBarang").getAttribute("data-kode") || "";
    let modal = Number(document.getElementById("namaBarang").getAttribute("data-modal") || 0);
    
    let laba = (modal > 0) ? (harga - modal) * jumlah : 0;

    if (nama === "" || harga <= 0 || jumlah <= 0) {
        alert("Nama barang, harga, dan jumlah wajib diisi.");
        return;
    }
    
    let subtotal = harga * jumlah;
    let barangSudahAda = daftarItem.find(function(item) {
        return item.nama.toLowerCase() === nama.toLowerCase();
    });

    if (barangSudahAda) {
        let jumlahBaru = barangSudahAda.jumlah + jumlah;
        if (stok !== "" && jumlahBaru > Number(stok)) {
            alert("Stok tidak mencukupi. Sisa stok: " + stok);
            return;
        }
        barangSudahAda.jumlah = jumlahBaru;
        barangSudahAda.subtotal = barangSudahAda.harga * barangSudahAda.jumlah;
        barangSudahAda.laba = (barangSudahAda.modal > 0) ? (barangSudahAda.harga - barangSudahAda.modal) * barangSudahAda.jumlah : 0;
    } else {
        daftarItem.push({
            kode: kode,
            nama: nama,
            harga: harga,
            modal: modal,
            jumlah: jumlah,
            stok: stok,
            stokAwal: stok,
            subtotal: subtotal,
            laba: laba
        });
    }

    hitungUlangTotal();
    tampilkanDaftarBelanja();
    updateTotalBelanja();
    kosongkanInputBarang();
    // ⚡ OPTIMASI TOUCH: Kembalikan fokus ke input nama barang/pencarian
    // Supaya kasir bisa langsung ketik barang kedua tanpa sentuh layar lagi
    setTimeout(() => {
        document.getElementById("namaBarang").focus();
    }, 50);
}

//======================================================
// 6. MASTER BARANG (SINKRONISASI GOOGLE SHEETS)
//======================================================
// Fungsi untuk kolom pencarian di menu Data Barang
function filterBarangMaster() {
    let keyword = document.getElementById("cariBarangMaster").value.toLowerCase().trim();
    let kategori = document.getElementById("filterKategoriMaster").value;
    let tbody = document.getElementById("bodyBarangMaster");
    if (!tbody) return;
    
    let baris = tbody.getElementsByTagName("tr");
    for (let i = 0; i < baris.length; i++) {
        let cells = baris[i].getElementsByTagName("td");
        if (cells.length < 4) continue;

        let txtKode = cells[1].innerText.toLowerCase();
        let txtNama = cells[2].innerText.toLowerCase();
        let txtKategori = cells[3].innerText; 

        let cocokKeyword = txtKode.includes(keyword) || txtNama.includes(keyword);
        let cocokKategori = (kategori === "Semua" || txtKategori === kategori);

        baris[i].style.display = (cocokKeyword && cocokKategori) ? "" : "none";
    }
}

function muatKodeBarangTerhapus() {
    try {
        kodeBarangTerhapus = JSON.parse(localStorage.getItem("kodeBarangTerhapus")) || [];
    } catch (e) {
        kodeBarangTerhapus = [];
    }
}

function simpanKodeBarangTerhapus() {
    localStorage.setItem("kodeBarangTerhapus", JSON.stringify(kodeBarangTerhapus));
}

function tandaiBarangTerhapus(kode) {
    let kodeBersih = String(kode || "").trim();
    if (!kodeBersih) return;
    if (!kodeBarangTerhapus.includes(kodeBersih)) {
        kodeBarangTerhapus.push(kodeBersih);
        simpanKodeBarangTerhapus();
    }
}

function batalTandaiBarangTerhapus(kode) {
    let kodeBersih = String(kode || "").trim();
    kodeBarangTerhapus = kodeBarangTerhapus.filter(k => k !== kodeBersih);
    simpanKodeBarangTerhapus();
}

function filterBarangTerhapus(data) {
    let daftar = Array.isArray(data) ? data : [];
    return daftar.filter(function(barang) {
        return !kodeBarangTerhapus.includes(String(barang.kode || "").trim());
    });
}
function ambilBarangDariSheet() {
    let elStatus = document.getElementById("statusSinkron");
    if (elStatus) {
        elStatus.innerHTML = "🔄 Menyinkronkan data...";
        elStatus.classList.add("show", "loading");
    }

    // Timer proteksi jika koneksi/server macet lebih dari 10 detik
    let timerTimeout = setTimeout(() => {
        if (elStatus && elStatus.classList.contains("loading")) {
            elStatus.innerHTML = "⚠️ Offline / Gagal Sinkron";
            elStatus.classList.remove("loading");
            setTimeout(() => elStatus.classList.remove("show"), 3000);
        }
    }, 10000);

    window.terimaDataBarang = function(data) {
        clearTimeout(timerTimeout); // Batalkan timeout jika berhasil
        dataBarang = filterBarangTerhapus(data);
        localStorage.setItem("cacheDataBarang", JSON.stringify(dataBarang));
        isiDropdownDanTabel(dataBarang);
        updateDashboard();
        
        if (elStatus) {
            elStatus.innerHTML = "✅ Data Sinkron";
            elStatus.classList.remove("loading");
            setTimeout(() => elStatus.classList.remove("show"), 2000);
        }
    };

    let lama = document.getElementById("loadBarang");
    if (lama) lama.remove();

    let script = document.createElement("script");
    script.id = "loadBarang";
    script.src = WEB_APP_URL + "?callback=terimaDataBarang";

    // Tangkap error jika script gagal dimuat (misal 404 / koneksi terputus)
    script.onerror = function() {
        clearTimeout(timerTimeout);
        if (elStatus) {
            elStatus.innerHTML = "❌ Gagal Terhubung ke Server";
            elStatus.classList.remove("loading");
            setTimeout(() => elStatus.classList.remove("show"), 3000);
        }
    };

    document.body.appendChild(script);
}

function isiDropdownDanTabel(data) {
    let select = document.getElementById("pilihBarang");
    if (!select) return;
    
    select.innerHTML = '<option value="">-- Pilih Barang --</option>';

    data.forEach(function(barang) {
        if (!barang.nama || !barang.harga) return;
        
        let option = document.createElement("option");
        option.value = `${barang.kode}|${barang.nama}|${barang.harga}|${barang.kategori}|${barang.stok}|${barang.modal}`;
        option.textContent = barang.nama;
        select.appendChild(option);
    });

    buatDatalistBarang();
    renderFavoritBarang();
    
    if(document.getElementById("menuBarang").style.display === "block") {
        tampilkanDataBarang();
    }
}

function buatDatalistBarang() {
    let select = document.getElementById("pilihBarang");
    let datalist = document.getElementById("daftarBarang");
    if (!datalist) return;
    
    datalist.innerHTML = "";
    for (let i = 1; i < select.options.length; i++) {
        let data = select.options[i].value.split("|");
        let nama = data.length >= 5 ? data[1] : data[0];
        if (nama) datalist.innerHTML += `<option value="${nama}">`;
    }
}

function isiBarangOtomatis() {
    let pilihan = document.getElementById("pilihBarang").value;
    if (pilihan === "") return;

    let data = pilihan.split("|");
    document.getElementById("namaBarang").value = data[1];
    document.getElementById("hargaBarang").value = Number(data[2]);
    document.getElementById("stokBarang").value = data[4] === "" ? "" : data[4];
    
    // Default jumlah beli diatur ke 1
    let inputJumlah = document.getElementById("jumlahBeli");
    inputJumlah.value = 1;

    let inputNama = document.getElementById("namaBarang");
    inputNama.setAttribute("data-kode", data[0]);
    inputNama.setAttribute("data-kategori", data[3]);
    inputNama.setAttribute("data-modal", data[5] || 0);

    // ⚡ OPTIMASI TOUCH: Otomatis fokus dan blok teks di input jumlah beli
    // Jadi kasir tinggal ketik angka baru di keyboard HP tanpa perlu menghapus angka "1" terlebih dahulu
    setTimeout(() => {
        inputJumlah.focus();
        inputJumlah.select();
    }, 50);
}
function filterBarangKategori() {
    let kategoriDipilih = document.getElementById("filterKategori").value;
    let selectBarang = document.getElementById("pilihBarang");

    for (let i = 1; i < selectBarang.options.length; i++) {
        let data = selectBarang.options[i].value.split("|");
        let kategoriBarang = data.length >= 5 ? data[3] : data[2];

        if (kategoriDipilih === "Semua" || kategoriBarang === kategoriDipilih) {
            selectBarang.options[i].hidden = false;
        } else {
            selectBarang.options[i].hidden = true;
        }
    }
    selectBarang.value = "";
    kosongkanInputBarang();
}

function cariBarangDariKetik() {
    let inputNama = document.getElementById("namaBarang");
    let namaDiketik = inputNama.value.trim().toLowerCase();
    let select = document.getElementById("pilihBarang");

    if (namaDiketik === "") {
        kosongkanInputBarang();
        return;
    }

    for (let i = 1; i < select.options.length; i++) {
        let value = select.options[i].value;
        if (value === "") continue;

        let data = value.split("|");
        if ((data[1] && data[1].toLowerCase() === namaDiketik) || (data[0] && data[0].toLowerCase() === namaDiketik)) {
            document.getElementById("pilihBarang").value = value;
            document.getElementById("hargaBarang").value = Number(data[2]);
            document.getElementById("stokBarang").value = data[4] === "" ? "" : data[4];
            document.getElementById("jumlahBeli").value = 1;

            inputNama.setAttribute("data-kode", data[0]);
            inputNama.setAttribute("data-kategori", data[3]);
            inputNama.setAttribute("data-modal", data[5] || 0);
            return;
        }
    }
}

function shortcutInputBarang(event) {
    if (event.key !== "Enter") return;
    event.preventDefault();

    let inputNama = document.getElementById("namaBarang");
    if (inputNama.getAttribute("data-kode")) {
        document.getElementById("jumlahBeli").focus();
        document.getElementById("jumlahBeli").select();
        return;
    }

    pilihBarangDariKeyword(inputNama.value, false);
}

function pilihBarangDariKeyword(keyword, langsungTambah) {
    let kata = String(keyword || "").trim().toLowerCase();
    if (!kata) return false;

    let kandidat = dataBarang.find(b =>
        String(b.nama || "").toLowerCase() === kata ||
        String(b.kode || "").toLowerCase() === kata
    );

    if (!kandidat) {
        kandidat = dataBarang.find(b =>
            String(b.nama || "").toLowerCase().includes(kata) ||
            String(b.kode || "").toLowerCase().includes(kata)
        );
    }

    if (!kandidat) {
        alert("Barang tidak ditemukan.");
        return false;
    }

    return pilihBarangByKode(kandidat.kode, 1, langsungTambah);
}

function pilihBarangByKode(kode, jumlah, langsungTambah) {
    let select = document.getElementById("pilihBarang");
    if (!select) return false;

    let optionValue = "";
    for (let i = 1; i < select.options.length; i++) {
        let data = select.options[i].value.split("|");
        if (data[0] === kode) {
            optionValue = select.options[i].value;
            break;
        }
    }

    if (!optionValue) return false;

    select.value = optionValue;
    isiBarangOtomatis();
    document.getElementById("jumlahBeli").value = jumlah || 1;

    if (langsungTambah) {
        tambahBarang();
    } else {
        let inputJumlah = document.getElementById("jumlahBeli");
        inputJumlah.focus();
        inputJumlah.select();
    }

    return true;
}

function muatFavoritBarang() {
    try {
        favoritBarang = JSON.parse(localStorage.getItem("favoritBarang")) || [];
    } catch (e) {
        favoritBarang = [];
    }
    renderFavoritBarang();
}

function simpanFavoritBarang() {
    localStorage.setItem("favoritBarang", JSON.stringify(favoritBarang));
}

function tambahFavoritDariInput() {
    let inputNama = document.getElementById("namaBarang");
    let kode = inputNama.getAttribute("data-kode") || "";

    if (!kode) {
        let berhasil = pilihBarangDariKeyword(inputNama.value, false);
        kode = inputNama.getAttribute("data-kode") || "";
        if (!berhasil || !kode) return;
    }

    if (!favoritBarang.includes(kode)) {
        favoritBarang.push(kode);
        simpanFavoritBarang();
        renderFavoritBarang();
    }
}

function hapusFavoritBarang(kode) {
    favoritBarang = favoritBarang.filter(k => k !== kode);
    simpanFavoritBarang();
    renderFavoritBarang();
}

function renderFavoritBarang() {
    let tempat = document.getElementById("barangFavorit");
    if (!tempat) return;

    let daftarFavorit = favoritBarang
        .map(kode => dataBarang.find(b => b.kode === kode))
        .filter(Boolean);

    if (daftarFavorit.length === 0) {
        tempat.innerHTML = `<p class="favorite-empty">Belum ada barang favorit.</p>`;
        return;
    }

    tempat.innerHTML = "";
    daftarFavorit.forEach(function(barang) {
        let item = document.createElement("div");
        item.className = "favorite-item";
        item.innerHTML = `
            <button type="button" title="Masukkan ke keranjang">${escapeHTML(barang.nama)}</button>
            <button class="favorite-remove" type="button" title="Hapus dari favorit">x</button>
        `;
        item.querySelector("button").addEventListener("click", function() {
            pilihBarangByKode(barang.kode, 1, true);
        });
        item.querySelector(".favorite-remove").addEventListener("click", function(event) {
            event.stopPropagation();
            hapusFavoritBarang(barang.kode);
        });
        tempat.appendChild(item);
    });
}

function pasangShortcutKasir() {
    document.addEventListener("keydown", function(event) {
        let modalTerbuka = document.getElementById("modalOverlay")?.style.display === "flex" ||
            document.getElementById("modalBarang")?.style.display === "flex";
        if (modalTerbuka) return;

        let target = event.target;
        let sedangKetik = target && ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName);

        if ((event.key === "/" && !sedangKetik) || event.key === "F2") {
            event.preventDefault();
            bukaMenu("kasir");
            setTimeout(() => {
                let input = document.getElementById("namaBarang");
                input.focus();
                input.select();
            }, 50);
        }
    });
}

function tampilkanDataBarang() {
    let tbody = document.getElementById("bodyBarangMaster");
    if (!tbody) return;
    tbody.innerHTML = "";

    dataBarang.forEach(function(barang, index) {
        let kode = barang.kode || "";
        let nama = barang.nama || "";
        let kategori = barang.kategori || "Lainnya";
        let modal = Number(barang.modal) || 0;
        let harga = Number(barang.harga) || 0;
        let laba = (modal > 0) ? (harga - modal) : 0;
        let stok = Number(barang.stok) || 0;
        
        let badgeClass = "badge-green";
        if (stok <= 0) badgeClass = "badge-red";
        else if (stok <= 5) badgeClass = "badge-yellow";

        let teksLaba = (modal > 0) ? formatRupiah(laba) : "<span style='color:var(--red); font-size:12px;'>-</span>";

        let tr = document.createElement("tr");
        tr.innerHTML = `
            <td style="text-align: center;">${index + 1}</td>
            <td>${escapeHTML(kode || '-')}</td>
            <td title="${escapeHTML(nama)}">${escapeHTML(nama)}</td>
            <td>${escapeHTML(kategori)}</td>
            <td style="color: var(--muted);">${formatRupiah(modal)}</td>
            <td style="font-weight: bold;">${formatRupiah(harga)}</td>
            <td style="color: var(--green-dark); font-weight: bold;">${teksLaba}</td>
            <td style="text-align: center;"><span class="badge ${badgeClass}">${stok}</span></td>
            <td>
                <div class="action-buttons-cell">
                    <button class="btn-mini btn-mini-edit" type="button" title="Edit Barang">Edit</button>
                    <button class="btn-mini btn-mini-stok" type="button" title="Tambah Stok">Stok</button>
                    <button class="btn-mini btn-mini-hapus" type="button" title="Hapus Barang">Hapus</button>
                </div>
            </td>
        `;
        tr.querySelector(".btn-mini-edit").addEventListener("click", function() {
            bukaModalEdit(kode, nama, modal, harga, kategori);
        });
        tr.querySelector(".btn-mini-stok").addEventListener("click", function() {
            bukaModalStok(kode, nama);
        });
        tr.querySelector(".btn-mini-hapus").addEventListener("click", function() {
            bukaModalHapus(kode, nama);
        });
        tbody.appendChild(tr);
    });
}

// ======================================================
// FUNGSI KONTROL CUSTOM MODAL
// ======================================================
function tutupModal() {
    document.getElementById("modalOverlay").style.display = "none";
}
function tutupModalBarang() {
    document.getElementById("modalBarang").style.display = "none";
}

// [BUG FIX 1] Sinkronisasi ID Modal Baru dengan HTML Terkini
function bukaModalBarang(mode) {
    document.getElementById("modalTitleBarang").innerText = "Tambah Barang Baru";
    document.getElementById("modalMode").value = mode || "tambah";
    document.getElementById("modalKodeLama").value = "";
    
    document.getElementById("modalKode").value = "";
    document.getElementById("modalNama").value = "";
    document.getElementById("modalKategori").value = "Makanan";
    document.getElementById("modalStok").value = "";
    document.getElementById("modalModal").value = "";
    document.getElementById("modalHarga").value = "";
    
    document.getElementById("modalBarang").style.display = "flex";
}

// [BUG FIX 2] Implementasi Payload Pengiriman Form CRUD Barang Baru / Update
function simpanBarangModal() {
    let mode = document.getElementById("modalMode").value;
    let kodeLama = document.getElementById("modalKodeLama").value;
    let kodeBaru = document.getElementById("modalKode").value;
    let nama = document.getElementById("modalNama").value.trim();
    let kategori = document.getElementById("modalKategori").value;
    let stok = document.getElementById("modalStok").value;
    let modalRp = document.getElementById("modalModal").value; 
    let harga = document.getElementById("modalHarga").value;   

    if(nama === "" || harga === "") {
        alert("Nama Barang dan Harga Jual wajib diisi!");
        return;
    }

    batalTandaiBarangTerhapus(kodeBaru || kodeLama);

    let payload = {
        tipe: (mode === "edit") ? "update_barang" : "barang_baru",
        kode: (mode === "edit") ? kodeLama : (kodeBaru || "BRG-" + Date.now()),
        nama: nama,
        kategori: kategori,
        stok: stok || 0,
        modal: modalRp || 0,
        harga: harga
    };
    
    tutupModalBarang();
    let elStatus = document.getElementById("statusSinkron");
    if (elStatus) {
        elStatus.innerHTML = "⏳ Memproses data...";
        elStatus.classList.add("show", "loading");
    }
    
    fetch(WEB_APP_URL, {
        method: "POST",
        mode: "no-cors",
        body: JSON.stringify(payload)
    })
    .then(() => {
        alert("Data berhasil diproses ke server!");
        setTimeout(ambilBarangDariSheet, 2000);
    })
    .catch(err => {
        console.error("Gagal kirim:", err);
        if(elStatus) elStatus.classList.remove("show");
    });
}

function bukaModalEdit(kode, nama, modalLama, hargaLama, kategoriLama) {
    document.getElementById("modalTitleBarang").innerText = "Edit Data Barang";
    document.getElementById("modalMode").value = "edit";
    document.getElementById("modalKodeLama").value = kode;
    
    document.getElementById("modalKode").value = kode;
    document.getElementById("modalNama").value = nama;
    document.getElementById("modalKategori").value = kategoriLama || "Makanan";
    
    let targetBarang = dataBarang.find(b => b.kode === kode);
    document.getElementById("modalStok").value = targetBarang ? targetBarang.stok : 0;
    
    document.getElementById("modalModal").value = modalLama;
    document.getElementById("modalHarga").value = hargaLama;
    
    document.getElementById("modalBarang").style.display = "flex";
}

function bukaModalStok(kode, nama) {
    document.getElementById("modalTitleGeneral").innerText = "Tambah Stok";
    document.getElementById("modalBody").innerHTML = `
        <p>Barang: <strong>${escapeHTML(nama)}</strong></p>
        <div class="filter-group">
            <label>Jumlah Penambahan Stok</label>
            <input type="number" id="modTambahStok" placeholder="Contoh: 10">
        </div>
    `;
    document.getElementById("modalFooter").innerHTML = `
        <button class="secondary-button" onclick="tutupModal()">Batal</button>
        <button id="btnSimpanStokModal" type="button">Simpan Stok</button>
    `;
    document.getElementById("btnSimpanStokModal").addEventListener("click", function() {
        eksekusiTambahStok(kode, nama);
    });
    document.getElementById("modalOverlay").style.display = "flex";
}

function eksekusiTambahStok(kode, nama) {
    let jumlah = Number(document.getElementById("modTambahStok").value);
    if (jumlah <= 0) return alert("Jumlah stok harus lebih dari 0!");
    
    tutupModal();
    let elStatus = document.getElementById("statusSinkron");
    if (elStatus) {
        elStatus.innerHTML = "⏳ Memproses data...";
        elStatus.classList.add("show", "loading");
    }
    
    // Menggunakan metode POST agar cocok dengan Apps Script baru
    let payload = {
        tipe: "tambah_stok",
        kode: kode,
        nama: nama,
        jumlahTambah: jumlah
    };

    fetch(WEB_APP_URL, {
        method: "POST",
        mode: "no-cors",
        body: JSON.stringify(payload)
    })
    .then(() => {
        setTimeout(ambilBarangDariSheet, 2000);
    })
    .catch(err => {
        console.error("Gagal tambah stok:", err);
        if(elStatus) elStatus.classList.remove("show");
    });
}

function bukaModalHapus(kode, nama) {
    document.getElementById("modalTitleGeneral").innerText = "Hapus Barang";
    document.getElementById("modalBody").innerHTML = `
        <p>Yakin ingin menghapus <strong>${escapeHTML(nama)}</strong> dari data barang?</p>
    `;
    document.getElementById("modalFooter").innerHTML = `
        <button class="secondary-button" onclick="tutupModal()">Batal</button>
        <button class="danger-button" id="btnHapusBarangModal" type="button">Hapus</button>
    `;
    document.getElementById("btnHapusBarangModal").addEventListener("click", function() {
        eksekusiHapusBarang(kode, nama);
    });
    document.getElementById("modalOverlay").style.display = "flex";
}

function eksekusiHapusBarang(kode, nama) {
    tutupModal();

    let elStatus = document.getElementById("statusSinkron");
    if (elStatus) {
        elStatus.innerHTML = "Menghapus barang...";
        elStatus.classList.add("show", "loading");
    }

    tandaiBarangTerhapus(kode);
    dataBarang = dataBarang.filter(function(barang) {
        return String(barang.kode || "") !== String(kode || "");
    });
    localStorage.setItem("cacheDataBarang", JSON.stringify(dataBarang));
    isiDropdownDanTabel(dataBarang);
    tampilkanDataBarang();
    updateDashboard();

    kirimHapusBarangKeSheet(kode, nama)
    .then(() => {
        if (elStatus) {
            elStatus.innerHTML = "Barang dihapus";
            elStatus.classList.remove("loading");
            setTimeout(() => elStatus.classList.remove("show"), 2000);
        }
        setTimeout(ambilBarangDariSheet, 2000);
    })
    .catch(err => {
        console.error("Gagal hapus barang:", err);
        if(elStatus) elStatus.classList.remove("show");
    });
}

function kirimHapusBarangKeSheet(kode, nama) {
    let payload = {
        tipe: "remove_barang",
        action: "hapus_barang",
        aksi: "hapus_barang",
        mode: "hapus",
        kode: kode,
        nama: nama
    };

    window.responHapusBarang = function() {};

    let scriptLama = document.getElementById("hapusBarangSheet");
    if (scriptLama) scriptLama.remove();

    let script = document.createElement("script");
    script.id = "hapusBarangSheet";
    script.src = WEB_APP_URL +
        `?callback=responHapusBarang&tipe=remove_barang&action=hapus_barang&aksi=hapus_barang&mode=hapus&kode=${encodeURIComponent(kode)}&nama=${encodeURIComponent(nama)}`;
    document.body.appendChild(script);

    return fetch(WEB_APP_URL, {
        method: "POST",
        mode: "no-cors",
        body: JSON.stringify(payload)
    });
}

function tambahStokKeSheet() {
    let inputNama = document.getElementById("namaBarang");
    let kode = inputNama.getAttribute("data-kode") || "";
    let nama = inputNama.value.trim();
    let jumlah = Number(document.getElementById("tambahStokBarang").value || 0);
    
    if (nama === "" || kode === "") return alert("Pilih barang dari daftar terlebih dahulu!");
    if (jumlah <= 0) return alert("Jumlah stok harus lebih dari 0.");

    let elStatus = document.getElementById("statusSinkron");
    if (elStatus) {
        elStatus.innerHTML = "⏳ Memproses stok...";
        elStatus.classList.add("show", "loading");
    }

    let payload = {
        tipe: "tambah_stok",
        kode: kode,
        nama: nama,
        jumlahTambah: jumlah
    };

    fetch(WEB_APP_URL, {
        method: "POST",
        mode: "no-cors",
        body: JSON.stringify(payload)
    })
    .then(() => {
        alert(`Berhasil menambah stok sebanyak ${jumlah} untuk ${nama}.`);
        document.getElementById("tambahStokBarang").value = "";
        setTimeout(ambilBarangDariSheet, 2000);
    })
    .catch(err => {
        console.error("Gagal tambah stok:", err);
        if(elStatus) elStatus.classList.remove("show");
    });
}

function ubahMetodePembayaran() {
    let metode = document.getElementById("metodePembayaran")?.value || "tunai";
    let inputPelanggan = document.getElementById("namaPelangganUtang");
    let inputBayar = document.getElementById("uangBayar");

    if (metode === "utang") {
        if (inputPelanggan) inputPelanggan.style.display = "block";
        if (inputBayar) {
            inputBayar.placeholder = "Pembayaran awal, boleh kosong";
        }
    } else {
        if (inputPelanggan) {
            inputPelanggan.style.display = "none";
            inputPelanggan.value = "";
        }
        if (inputBayar) inputBayar.placeholder = "Uang bayar";
    }
}

//======================================================
// 7. PEMBAYARAN KASIR
//======================================================

function hitungKembalian() {
    if (sudahDibayar) return alert("Transaksi sudah dibayar.");

    let metode = document.getElementById("metodePembayaran")?.value || "tunai";
    let bayar = Number(document.getElementById("uangBayar").value || 0);
    let kasirNama = document.getElementById("namaKasir").value;
    let namaPelanggan = document.getElementById("namaPelangganUtang")?.value.trim() || "";

    if (kasirNama === "") return alert("Nama kasir wajib diisi.");
    if (total <= 0) return alert("Keranjang kosong.");
    if (metode === "utang" && namaPelanggan === "") return alert("Nama pelanggan wajib diisi untuk transaksi utang.");
    if (metode === "tunai" && bayar < total) return alert("Uang bayar kurang.");
    if (metode === "utang" && bayar > total) return alert("Pembayaran awal tidak boleh lebih dari total belanja.");
    document.getElementById("uangBayar").value = bayar;

    let kembalian = metode === "utang" ? 0 : bayar - total;
    let sisaUtang = metode === "utang" ? total - bayar : 0;
    document.getElementById("hasilKembalian").innerHTML = metode === "utang"
        ? "Sisa Utang: " + formatRupiah(sisaUtang)
        : "Kembalian: " + formatRupiah(kembalian);

    buatStruk();

    sudahDibayar = true;
    document.getElementById("tombolBayar").disabled = true;
    document.getElementById("tombolBayar").innerHTML = "Sudah Dibayar";
    document.getElementById("tombolPrint").disabled = false;
    document.getElementById("tombolTambahBarang").disabled = true;
    
    kunciInputTransaksi();
    tampilkanDaftarBelanja();
}

function enterBayar(event) {
    if (event.key === "Enter") hitungKembalian();
}
function enterTambahBarang(event) {
    if (event.key === "Enter") tambahBarang();
}

function buatStruk() {
    let kasirNama = document.getElementById("namaKasir").value;
    let tanggal = document.getElementById("tanggalTransaksi").innerHTML;
    let bayar = Number(document.getElementById("uangBayar").value);
    let kembalian = bayar - total;
    let daftar = "";
    let totalLaba = hitungTotalLaba();
    let metode = document.getElementById("metodePembayaran")?.value || "tunai";
    let namaPelanggan = document.getElementById("namaPelangganUtang")?.value.trim() || "";
    let labelMetode = metode === "utang" ? "UTANG" : "TUNAI";
    let sisaUtang = metode === "utang" ? Math.max(total - bayar, 0) : 0;
    if (metode === "utang") kembalian = 0;

    // Ambil data profil toko secara real-time dari localStorage
    let namaToko = localStorage.getItem("setNamaToko") || "WARUNG BAROKAH TANJUNG";
    let alamatToko = localStorage.getItem("setAlamatToko") || "";
    let telpToko = localStorage.getItem("setTelpToko") || "";
    let footerToko = localStorage.getItem("setKakiStruk") || "Terima Kasih";

    // ⚡ AMBIL NOMOR TOKEN YANG DIKETIK KASIR
    let nomorToken = document.getElementById("nomorTokenListrik").value.trim();
    let barisToken = "";
    
    // Jika kasir mengisi nomor token, susun teksnya untuk struk
    if (nomorToken !== "") {
        barisToken = `--------------------------------\n` +
                     `⚡ NOMOR TOKEN PLN / VOUCHER:\n` +
                     `${nomorToken}\n`;
    }

    daftarItem.forEach(function(item) {
        daftar += `${item.nama}\n  ${item.jumlah} x ${formatRupiah(item.harga)} = ${formatRupiah(item.subtotal)}\n`;
    });

    // Susun struk belanja dinamis
    document.getElementById("struk").innerHTML =
        `${namaToko}\n` +
        `${alamatToko}\n` +
        `Telp: ${telpToko}\n` +
        `--------------------------------\n` +
        `No: Transaksi #${nomorTransaksi}\n` +
        `Tgl: ${tanggal}\n` +
        `Kasir: ${kasirNama}\n` +
        `--------------------------------\n` +
        daftar + 
        `--------------------------------\n` +
        `TOTAL     : ${formatRupiah(total)}\n` +
        `METODE    : ${labelMetode}\n` +
        (metode === "utang" ? `PELANGGAN : ${namaPelanggan}\n` : "") +
        `BAYAR     : ${formatRupiah(bayar)}\n` +
        (metode === "utang" ? `SISA UTANG: ${formatRupiah(sisaUtang)}\n` : `KEMBALIAN : ${formatRupiah(kembalian)}\n`) +
        barisToken + // ⚡ Nomor token otomatis terselip di sini jika ada isinya
        `--------------------------------\n` +
        `${footerToko}\n`;

    // Kirim data ke Google Sheets
    let dataTransaksi = {
        tanggal: tanggal,
        kasir: kasirNama,
        daftar: daftar,
        total: total,
        bayar: bayar,
        kembalian: kembalian,
        totalLaba: totalLaba,
        metode: metode,
        pelanggan: namaPelanggan,
        bayarAwal: bayar,
        sisaUtang: sisaUtang,
        token: nomorToken, // Tambahkan data token agar ikut terarsip di cloud jika perlu
        items: JSON.parse(JSON.stringify(daftarItem))
    };

    fetch(WEB_APP_URL, { method: "POST", mode: "no-cors", body: JSON.stringify(dataTransaksi) });
    if (metode === "utang") simpanUtangDariTransaksi(dataTransaksi);

    // Kosongkan kembali input token setelah transaksi selesai
    document.getElementById("nomorTokenListrik").value = "";
    if (document.getElementById("namaPelangganUtang")) document.getElementById("namaPelangganUtang").value = "";

    setTimeout(function() {
        ambilBarangDariSheet();
        ambilRiwayatDariSheet();
    }, 2000);
}
//======================================================
//  5: MODUL PENGATURAN TOKO & STRUK DINAMIS
//======================================================

// Fungsi memuat data toko saat menu pengaturan dibuka
function muatPengaturanToko() {
    document.getElementById("setNamaToko").value = localStorage.getItem("setNamaToko") || "WARUNG BAROKAH TANJUNG";
    document.getElementById("setAlamatToko").value = localStorage.getItem("setAlamatToko") || "Jalan Wisata RT1 Tanjung Harapan";
    document.getElementById("setTelpToko").value = localStorage.getItem("setTelpToko") || "0812-5333-3996";
    document.getElementById("setKakiStruk").value = localStorage.getItem("setKakiStruk") || "Terima Kasih";
}

// Fungsi menyimpan data ke localStorage
function simpanPengaturanToko() {
    let nama = document.getElementById("setNamaToko").value.trim() || "WARUNG BAROKAH TANJUNG";
    let alamat = document.getElementById("setAlamatToko").value.trim() || "Jalan Wisata RT1 Tanjung Harapan";
    let telp = document.getElementById("setTelpToko").value.trim() || "0812-5333-3996";
    let footer = document.getElementById("setKakiStruk").value.trim() || "Terima Kasih";

    localStorage.setItem("setNamaToko", nama.toUpperCase());
    localStorage.setItem("setAlamatToko", alamat);
    localStorage.setItem("setTelpToko", telp);
    localStorage.setItem("setKakiStruk", footer);
    if(document.getElementById("namaTokoDashboard")) {
        document.getElementById("namaTokoDashboard").innerText = nama.toUpperCase();
    }
    
    alert("✅ Profil warung berhasil diperbarui!");
    updateDashboard(); //[cite: 3]

}

// Pemicu otomatis memuat data saat halaman dimuat pertama kali
let onloadLama = window.onload;
window.onload = function() {
    if (onloadLama) onloadLama();
    // Pastikan data default langsung tersimpan jika cache masih kosong
    if (!localStorage.getItem("setNamaToko")) {
    localStorage.setItem("setNamaToko", "WARUNG BAROKAH TANJUNG");
    localStorage.setItem("setAlamatToko", "Jln Nelayan RT1 Tanjung Harapan");
    localStorage.setItem("setTelpToko", "0812-5333-3996");
    localStorage.setItem("setKakiStruk", "Terima Kasih, Selamat Belanja Kembali");
}
};

//======================================================
// 8. RIWAYAT TRANSAKSI DARI CLOUD
//======================================================

function ambilRiwayatDariSheet() {
    window.terimaDataRiwayat = function(data) {
        riwayatTransaksi = data;
        localStorage.setItem("cacheDataRiwayat", JSON.stringify(data));
        
        nomorTransaksi = riwayatTransaksi.length + 1;
        let elNomor = document.getElementById("nomorTransaksi");
        if(elNomor) elNomor.innerHTML = "Transaksi #" + nomorTransaksi;
        
        tampilkanRiwayat();
        tampilkanRekapHariIni();
        updateDashboard();
        
        if(document.getElementById("menuLaporan").style.display === "block") {
            filterLaporan();
        }
    };

    let scriptLama = document.getElementById("loadRiwayat");
    if (scriptLama) scriptLama.remove();

    let script = document.createElement("script");
    script.id = "loadRiwayat";
    script.src = WEB_APP_URL + "?callback=terimaDataRiwayat&tipe=riwayat"; 
    document.body.appendChild(script);
}

function tampilkanRiwayat() {
    let tempat = document.getElementById("riwayat");
    if (!tempat) return;
    tempat.innerHTML = "";

    riwayatTransaksi.forEach(function(t, index) {
        let jumlahItem = hitungJumlahItemRiwayat(t);
        let batal = transaksiSudahBatal(t);
        let baris = document.createElement("tr");
        baris.className = "riwayat-row" + (batal ? " transaksi-batal" : "");
        baris.title = "Klik untuk melihat detail transaksi";
        baris.innerHTML = `
            <td style="text-align: center;">${index + 1}</td>
            <td>${escapeHTML(t.tanggal || "-")}</td>
            <td>${escapeHTML(t.kasir || "-")}</td>
            <td style="text-align: center;">${jumlahItem}</td>
            <td>${formatRupiah(t.total)}${batal ? "<br><span class='status-batal'>Batal/Retur</span>" : ""}</td>
            <td style="color: #146b5c; font-weight: bold;">${batal ? "-" : formatRupiah(t.totalLaba || 0)}</td>
            <td style="text-align: center;"><button class="btn-mini secondary-button" type="button">Detail</button></td>
        `;
        baris.addEventListener("click", function() {
            bukaDetailTransaksi(index);
        });
        tempat.appendChild(baris);
    });
}

function hitungJumlahItemRiwayat(t) {
    let items = ambilItemsRiwayat(t);
    if (items.length > 0) {
        return items.reduce((jumlah, item) => jumlah + Number(item.jumlah || 0), 0);
    }

    if (!t.daftar || t.daftar.trim() === "") return 0;
    return t.daftar
        .split("\n")
        .filter(baris => baris.trim() !== "" && !baris.trim().match(/^\d+\s*x\s/i))
        .length;
}

function ambilItemsRiwayat(t) {
    if (Array.isArray(t.items)) return t.items;
    if (typeof t.items === "string" && t.items.trim() !== "") {
        try {
            let hasil = JSON.parse(t.items);
            return Array.isArray(hasil) ? hasil : [];
        } catch (e) {
            return [];
        }
    }
    return [];
}

function bukaDetailTransaksi(index) {
    let transaksi = riwayatTransaksi[index];
    if (!transaksi) return;
    let batal = transaksiSudahBatal(transaksi);

    document.getElementById("modalTitleGeneral").innerText = "Detail Transaksi";
    document.getElementById("modalBody").innerHTML = buatHTMLDetailTransaksi(transaksi);
    document.getElementById("modalFooter").innerHTML = `
        <button class="secondary-button" onclick="tutupModal()">Tutup</button>
        <button id="btnCetakUlangStruk" type="button">Cetak Ulang Struk</button>
        ${batal ? "" : `<button class="danger-button" id="btnBatalTransaksi" type="button">Batal / Retur</button>`}
    `;
    document.getElementById("btnCetakUlangStruk").addEventListener("click", function() {
        cetakUlangStruk(index);
    });
    let btnBatal = document.getElementById("btnBatalTransaksi");
    if (btnBatal) {
        btnBatal.addEventListener("click", function() {
            tutupModal();
            bukaModalBatalTransaksi(index);
        });
    }
    document.getElementById("modalOverlay").style.display = "flex";
}

function buatHTMLDetailTransaksi(t) {
    let daftarHTML = "";
    let items = ambilItemsRiwayat(t);
    let batal = transaksiSudahBatal(t);
    let metode = t.metode === "utang" ? "Utang Pelanggan" : "Tunai";

    if (items.length > 0) {
        daftarHTML = `
            <div class="detail-items">
                ${items.map(item => `
                    <div class="detail-item-row">
                        <strong>${escapeHTML(item.nama || "-")}</strong>
                        <span>${Number(item.jumlah || 0)} x ${formatRupiah(item.harga)} = ${formatRupiah(item.subtotal)}</span>
                    </div>
                `).join("")}
            </div>
        `;
    } else {
        daftarHTML = `<pre class="detail-pre">${escapeHTML(t.daftar || "Rincian barang tidak tersedia.")}</pre>`;
    }

    return `
        <div class="detail-transaksi">
            <div class="detail-grid">
                <div><span>Tanggal</span><strong>${escapeHTML(t.tanggal || "-")}</strong></div>
                <div><span>Kasir</span><strong>${escapeHTML(t.kasir || "-")}</strong></div>
                <div><span>Total</span><strong>${formatRupiah(t.total)}</strong></div>
                <div><span>Laba</span><strong>${formatRupiah(t.totalLaba || 0)}</strong></div>
                <div><span>Uang Bayar</span><strong>${formatRupiah(t.bayar || 0)}</strong></div>
                <div><span>Kembalian</span><strong>${formatRupiah(t.kembalian || 0)}</strong></div>
                <div><span>Metode</span><strong>${escapeHTML(metode)}</strong></div>
                <div><span>Status</span><strong>${batal ? "Batal/Retur" : "Selesai"}</strong></div>
                ${t.metode === "utang" ? `<div><span>Sisa Utang Awal</span><strong>${formatRupiah(t.sisaUtang || 0)}</strong></div>` : ""}
            </div>
            ${t.pelanggan ? `<p class="detail-token"><strong>Pelanggan:</strong> ${escapeHTML(t.pelanggan)}</p>` : ""}
            ${t.token ? `<p class="detail-token"><strong>Token/Catatan:</strong> ${escapeHTML(t.token)}</p>` : ""}
            <h3>Rincian Barang</h3>
            ${daftarHTML}
        </div>
    `;
}

function susunStrukDariRiwayat(t) {
    let namaToko = localStorage.getItem("setNamaToko") || "WARUNG BAROKAH TANJUNG";
    let alamatToko = localStorage.getItem("setAlamatToko") || "";
    let telpToko = localStorage.getItem("setTelpToko") || "";
    let footerToko = localStorage.getItem("setKakiStruk") || "Terima Kasih";
    let daftar = t.daftar || "";
    let items = ambilItemsRiwayat(t);
    let metode = t.metode === "utang" ? "UTANG" : "TUNAI";

    if ((!daftar || daftar.trim() === "") && items.length > 0) {
        daftar = items.map(item => {
            return `${item.nama}\n  ${Number(item.jumlah || 0)} x ${formatRupiah(item.harga)} = ${formatRupiah(item.subtotal)}`;
        }).join("\n");
        if (daftar) daftar += "\n";
    }

    let barisToken = "";
    if (t.token) {
        barisToken = `--------------------------------\n` +
                     `NOMOR TOKEN PLN / VOUCHER:\n` +
                     `${t.token}\n`;
    }

    return `${namaToko}\n` +
        `${alamatToko}\n` +
        `Telp: ${telpToko}\n` +
        `--------------------------------\n` +
        `STRUK CETAK ULANG\n` +
        `Tgl: ${t.tanggal || "-"}\n` +
        `Kasir: ${t.kasir || "-"}\n` +
        `--------------------------------\n` +
        daftar +
        `--------------------------------\n` +
        `TOTAL     : ${formatRupiah(t.total)}\n` +
        `METODE    : ${metode}\n` +
        (t.pelanggan ? `PELANGGAN : ${t.pelanggan}\n` : "") +
        `BAYAR     : ${formatRupiah(t.bayar || 0)}\n` +
        (t.metode === "utang" ? `SISA UTANG: ${formatRupiah(t.sisaUtang || 0)}\n` : `KEMBALIAN : ${formatRupiah(t.kembalian || 0)}\n`) +
        barisToken +
        `--------------------------------\n` +
        `${footerToko}\n`;
}

function cetakUlangStruk(index) {
    let transaksi = riwayatTransaksi[index];
    if (!transaksi) return;

    document.getElementById("struk").innerText = susunStrukDariRiwayat(transaksi);
    document.getElementById("tombolPrint").disabled = false;
    tutupModal();
    setTimeout(() => window.print(), 150);
}

function hapusRiwayat() {
    alert("Data riwayat sekarang tersinkronisasi aman di sistem Cloud Google Sheets.\nPenghapusan manual dinonaktifkan untuk menjaga keamanan data.");
}

function buatIdTransaksi(t) {
    return [
        t.tanggal || "",
        t.kasir || "",
        t.total || 0,
        (t.daftar || "").slice(0, 60)
    ].join("|");
}

function muatTransaksiDibatalkan() {
    try {
        transaksiDibatalkan = JSON.parse(localStorage.getItem("transaksiDibatalkan")) || [];
    } catch (e) {
        transaksiDibatalkan = [];
    }
}

function simpanTransaksiDibatalkan() {
    localStorage.setItem("transaksiDibatalkan", JSON.stringify(transaksiDibatalkan));
}

function transaksiSudahBatal(t) {
    return Boolean(t.batal) ||
        transaksiDibatalkan.some(r => r.id === buatIdTransaksi(t));
}

function bukaModalBatalTransaksi(index) {
    let transaksi = riwayatTransaksi[index];
    if (!transaksi) return;
    if (transaksiSudahBatal(transaksi)) return alert("Transaksi ini sudah pernah dibatalkan/diretur.");

    document.getElementById("modalTitleGeneral").innerText = "Batal / Retur Transaksi";
    document.getElementById("modalBody").innerHTML = `
        <p>Batalkan transaksi milik <strong>${escapeHTML(transaksi.kasir || "-")}</strong> sebesar <strong>${formatRupiah(transaksi.total)}</strong>?</p>
        <div class="filter-group">
            <label>Alasan batal / retur</label>
            <input type="text" id="alasanBatalTransaksi" placeholder="Contoh: salah input / barang dikembalikan">
        </div>
    `;
    document.getElementById("modalFooter").innerHTML = `
        <button class="secondary-button" onclick="tutupModal()">Batal</button>
        <button class="danger-button" id="btnKonfirmasiBatalTransaksi" type="button">Batalkan Transaksi</button>
    `;
    document.getElementById("btnKonfirmasiBatalTransaksi").addEventListener("click", function() {
        eksekusiBatalTransaksi(index);
    });
    document.getElementById("modalOverlay").style.display = "flex";
}

function eksekusiBatalTransaksi(index) {
    let transaksi = riwayatTransaksi[index];
    if (!transaksi || transaksiSudahBatal(transaksi)) return;

    let alasan = document.getElementById("alasanBatalTransaksi")?.value.trim() || "Batal/retur transaksi";
    let record = {
        id: buatIdTransaksi(transaksi),
        tanggalBatal: new Date().toLocaleString("id-ID"),
        alasan: alasan,
        transaksi: transaksi
    };

    transaksiDibatalkan.push(record);
    simpanTransaksiDibatalkan();
    kembalikanStokLokal(transaksi);
    tandaiUtangBatal(transaksi);

    fetch(WEB_APP_URL, {
        method: "POST",
        mode: "no-cors",
        body: JSON.stringify({
            tipe: "batal_transaksi",
            alasan: alasan,
            transaksi: transaksi
        })
    }).catch(err => console.error("Gagal kirim batal transaksi:", err));

    tutupModal();
    tampilkanRiwayat();
    tampilkanRekapHariIni();
    updateDashboard();
    if (document.getElementById("menuLaporan").style.display === "block") filterLaporan();
    alert("Transaksi ditandai batal/retur. Stok lokal sudah dikembalikan.");
}

function kembalikanStokLokal(transaksi) {
    let items = ambilRincianBarangTransaksi(transaksi);
    if (items.length === 0) return;

    dataBarang.forEach(function(barang) {
        let item = items.find(i => i.kode && i.kode === barang.kode);
        if (item) barang.stok = Number(barang.stok || 0) + Number(item.jumlah || 0);
    });

    localStorage.setItem("cacheDataBarang", JSON.stringify(dataBarang));
    isiDropdownDanTabel(dataBarang);
}

function kirimPostUtangKeCloud(payload) {
    return fetch(WEB_APP_URL, {
        method: "POST",
        mode: "no-cors",
        body: JSON.stringify(payload)
    }).catch(function(err) {
        console.error("Gagal sinkron utang ke cloud:", err);
    });
}

function normalisasiDataUtangDariCloud(data) {
    if (!Array.isArray(data)) return [];

    return data.map(function(item, idx) {
        // Mendukung format objek dari sheet per-baris maupun format lama jika ada
        if (item && item.pelanggan !== undefined) {
            let totalUtang = Number(item.total !== undefined ? item.total : (item.nominal || 0)) || 0;
            let statusRaw = String(item.status || "belum_lunas").toLowerCase();
            let isLunas = statusRaw === "lunas";
            let isBatal = statusRaw === "batal";
            let dibayar = Number(item.dibayar || (isLunas ? totalUtang : 0)) || 0;
            let sisa = item.sisa !== undefined
                ? Number(item.sisa) || 0
                : (isLunas || isBatal ? 0 : Math.max(totalUtang - dibayar, 0));

            return {
                id: String(item.id || ("UTG-ROW-" + (item.baris || (idx + 2)))),
                baris: item.baris || (idx + 2),
                tanggal: String(item.tanggal || "-"),
                pelanggan: String(item.pelanggan || "-"),
                keterangan: String(item.keterangan || ""),
                total: totalUtang,
                dibayar: dibayar,
                sisa: sisa,
                status: isBatal ? "batal" : (isLunas || sisa <= 0 ? "lunas" : "belum_lunas"),
                tanggalLunas: item.tanggalLunas || "",
                pembayaran: Array.isArray(item.pembayaran) ? item.pembayaran : []
            };
        }
        return null;
    }).filter(Boolean);
}

function kunciUnikUtang(u) {
    let id = String(u.id || "").trim();
    if (id) return "ID:" + id;
    return [
        normalisasiNamaPelanggan(u.pelanggan),
        String(u.tanggal || "").trim(),
        Number(u.total || 0)
    ].join("|");
}

function ambilUtangDariSheet() {
    window.terimaDataUtang = function(data) {
        if (!Array.isArray(data)) return;
        let dataCloud = normalisasiDataUtangDariCloud(data);

        let setCloud = new Set(dataCloud.map(function(item) {
            return kunciUnikUtang(item);
        }));

        // Juga cek pencocokan pelanggan + tanggal + total agar tidak dobel walau ID sedikit beda
        let lokalBelumSinkron = catatanUtang.filter(function(lokal) {
            let kLokal = kunciUnikUtang(lokal);
            if (setCloud.has(kLokal)) return false;

            let samaIsi = dataCloud.some(function(cloud) {
                return normalisasiNamaPelanggan(cloud.pelanggan) === normalisasiNamaPelanggan(lokal.pelanggan)
                    && Number(cloud.total || 0) === Number(lokal.total || 0)
                    && String(cloud.tanggal || "").split(",")[0].trim() === String(lokal.tanggal || "").split(",")[0].trim();
            });
            return !samaIsi;
        });

        catatanUtang = dataCloud.concat(lokalBelumSinkron);
        simpanCatatanUtang();
        renderDaftarUtang();
    };

    let scriptLama = document.getElementById("loadUtang");
    if (scriptLama) scriptLama.remove();

    let script = document.createElement("script");
    script.id = "loadUtang";
    script.src = WEB_APP_URL + "?callback=terimaDataUtang&tipe=utang&_t=" + Date.now();
    document.body.appendChild(script);
}

function muatCatatanUtang() {
    try {
        catatanUtang = JSON.parse(localStorage.getItem("catatanUtang")) || [];
    } catch (e) {
        catatanUtang = [];
    }
    renderDaftarUtang();
}

function simpanCatatanUtang() {
    localStorage.setItem("catatanUtang", JSON.stringify(catatanUtang));
}

function simpanUtangDariTransaksi(t) {
    let totalUtang = Number(t.total || 0);
    let dibayar = Number(t.bayarAwal || t.bayar || 0);
    let sisa = Math.max(totalUtang - dibayar, 0);
    let idUtang = buatIdTransaksi(t);
    let statusUtang = sisa <= 0 ? "lunas" : "belum_lunas";

    let recordUtang = {
        id: idUtang,
        tanggal: t.tanggal,
        pelanggan: t.pelanggan,
        keterangan: t.daftar || "",
        total: totalUtang,
        dibayar: dibayar,
        sisa: sisa,
        nominal: sisa > 0 ? sisa : totalUtang,
        status: statusUtang,
        pembayaran: dibayar > 0 ? [{
            tanggal: t.tanggal,
            jumlah: dibayar,
            catatan: "Pembayaran awal"
        }] : [],
        transaksi: t
    };

    catatanUtang.push(recordUtang);
    simpanCatatanUtang();
    renderDaftarUtang();

    kirimPostUtangKeCloud({
        tipe: "tambah_utang",
        id: recordUtang.id,
        tanggal: recordUtang.tanggal,
        pelanggan: recordUtang.pelanggan,
        keterangan: recordUtang.keterangan,
        total: recordUtang.total,
        dibayar: recordUtang.dibayar,
        sisa: recordUtang.sisa,
        nominal: recordUtang.nominal,
        status: recordUtang.status
    }).then(function() {
        setTimeout(ambilUtangDariSheet, 1500);
    });
}

function renderDaftarUtang() {
    let tbody = document.getElementById("bodyUtang");
    if (!tbody) return;

    tbody.innerHTML = "";
    if (catatanUtang.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:20px;">Belum ada catatan utang.</td></tr>`;
        renderRekapUtangPelanggan();
        return;
    }

    catatanUtang.forEach(function(utang, index) {
        let totalUtang = Number(utang.total || 0);
        let dibayar = Number(utang.dibayar || 0);
        let sisa = utang.sisa !== undefined ? Number(utang.sisa || 0) : Math.max(totalUtang - dibayar, 0);
        let lunas = utang.status === "lunas";
        let batal = utang.status === "batal";
        if (!batal && sisa <= 0) lunas = true;

        tbody.innerHTML += `
            <tr class="${lunas || batal ? "utang-lunas" : ""}">
                <td>${escapeHTML(utang.tanggal || "-")}</td>
                <td>${escapeHTML(utang.pelanggan || "-")}</td>
                <td>${formatRupiah(totalUtang)}</td>
                <td>${formatRupiah(dibayar)}</td>
                <td>${batal ? "Batal" : formatRupiah(sisa)}</td>
                <td style="text-align:center;">
                    ${lunas || batal ? "" : `<button class="btn-mini" onclick="bukaModalBayarUtang(${index})">Bayar</button>`}
                </td>
            </tr>
        `;
    });

    renderRekapUtangPelanggan();
}

function normalisasiNamaPelanggan(nama) {
    return String(nama || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function kelompokkanUtangPerPelanggan() {
    let grup = {};

    catatanUtang.forEach(function(utang, indexAsli) {
        let namaAsli = String(utang.pelanggan || "-").trim() || "-";
        let kunci = normalisasiNamaPelanggan(namaAsli);
        let totalNota = Number(utang.total || 0);
        let dibayarNota = Number(utang.dibayar || 0);
        let batal = utang.status === "batal";
        let sisaNota = batal
            ? 0
            : (utang.sisa !== undefined ? Math.max(Number(utang.sisa) || 0, 0) : Math.max(totalNota - dibayarNota, 0));
        let lunas = !batal && (utang.status === "lunas" || sisaNota <= 0);

        if (!grup[kunci]) {
            grup[kunci] = {
                kunci: kunci,
                pelanggan: namaAsli,
                totalUtang: 0,
                totalDibayar: 0,
                totalSisa: 0,
                jumlahNota: 0,
                jumlahNotaAktif: 0,
                nota: []
            };
        }

        if (!batal) {
            grup[kunci].totalUtang += totalNota;
            grup[kunci].totalDibayar += dibayarNota;
            grup[kunci].totalSisa += sisaNota;
            grup[kunci].jumlahNotaAktif += 1;
        }
        grup[kunci].jumlahNota += 1;

        grup[kunci].nota.push({
            indexAsli: indexAsli,
            id: utang.id || "-",
            tanggal: utang.tanggal || "-",
            keterangan: utang.keterangan || utang.transaksi?.daftar || "-",
            total: totalNota,
            dibayar: dibayarNota,
            sisa: sisaNota,
            lunas: lunas,
            batal: batal
        });
    });

    return Object.values(grup).sort(function(a, b) {
        return b.totalSisa - a.totalSisa || a.pelanggan.localeCompare(b.pelanggan, "id");
    });
}

function renderRekapUtangPelanggan() {
    let wadah = document.getElementById("rekapUtangPelanggan");
    if (!wadah) return;

    let daftarPelanggan = kelompokkanUtangPerPelanggan();
    if (daftarPelanggan.length === 0) {
        wadah.innerHTML = `<p style="color:var(--muted); font-size:13px;">Belum ada rekap utang pembeli.</p>`;
        return;
    }

    wadah.innerHTML = daftarPelanggan.map(function(p) {
        let statusTeks = p.totalSisa > 0
            ? `<strong style="color:var(--red);">Sisa: ${formatRupiah(p.totalSisa)}</strong>`
            : `<span style="color:var(--green-dark); font-weight:bold;">Lunas / Tidak ada sisa</span>`;

        let kunciEncoded = escapeHTML(encodeURIComponent(p.kunci));
        let tombolBayarSekaligus = p.totalSisa > 0
            ? `<button class="btn-mini" type="button" onclick="bukaModalBayarSekaligusPelanggan('${kunciEncoded}')">Bayar Sekaligus</button>`
            : "";

        return `
            <div class="rekap-utang-card" style="border:1px solid #ddd; border-radius:8px; padding:10px 12px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
                <div>
                    <div><strong>${escapeHTML(p.pelanggan)}</strong> <span style="font-size:12px; color:var(--muted);">(${p.jumlahNotaAktif} nota aktif / ${p.jumlahNota} total nota)</span></div>
                    <div style="font-size:13px; margin-top:2px;">Total Utang: ${formatRupiah(p.totalUtang)} | ${statusTeks}</div>
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button class="btn-mini secondary-button" type="button" onclick="bukaModalNotaPelanggan('${kunciEncoded}')">Lihat Nota</button>
                    ${tombolBayarSekaligus}
                </div>
            </div>
        `;
    }).join("");
}
function bukaModalNotaPelanggan(kunciEncoded) {
    let kunci = decodeURIComponent(kunciEncoded || "");
    let grup = kelompokkanUtangPerPelanggan().find(function(item) {
        return item.kunci === kunci;
    });
    if (!grup) return;

    let daftarNotaHTML = grup.nota.map(function(n, idx) {
        let labelStatus = n.batal
            ? `<span style="color:var(--muted);">Batal</span>`
            : (n.lunas
                ? `<span style="color:var(--green-dark); font-weight:bold;">Lunas</span>`
                : `<span style="color:var(--red); font-weight:bold;">Sisa ${formatRupiah(n.sisa)}</span>`);

        let tombolBayar = (!n.lunas && !n.batal)
            ? `<button class="btn-mini" type="button" onclick="tutupModal(); setTimeout(() => bukaModalBayarUtang(${n.indexAsli}), 50);">Bayar Nota</button>`
            : "";

        return `
            <div style="border:1px solid #e2e2e2; border-radius:8px; padding:10px; margin-bottom:8px; background:#fafafa;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <strong>Nota #${idx + 1}</strong>
                    <span>${labelStatus}</span>
                </div>
                <div style="font-size:12px; color:var(--muted); margin:2px 0 6px;">Tanggal: ${escapeHTML(n.tanggal)}</div>
                <pre style="white-space:pre-wrap; font-family:inherit; font-size:12px; margin:0 0 6px; background:#fff; padding:6px; border-radius:4px; border:1px solid #eee;">${escapeHTML(n.keterangan)}</pre>
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; gap:8px; flex-wrap:wrap;">
                    <span>Total: <strong>${formatRupiah(n.total)}</strong> | Dibayar: <strong>${formatRupiah(n.dibayar)}</strong></span>
                    ${tombolBayar}
                </div>
            </div>
        `;
    }).join("");

    let kunciUrlAman = escapeHTML(encodeURIComponent(grup.kunci));
    let tombolBayarSekaligus = grup.totalSisa > 0
        ? `<div style="margin-top:8px;"><button class="btn-mini" type="button" onclick="bukaModalBayarSekaligusPelanggan('${kunciUrlAman}')">Bayar Sekaligus (${formatRupiah(grup.totalSisa)})</button></div>`
        : "";

    let modalCard = document.querySelector("#modalOverlay .modal-card");
    let modalBody = document.getElementById("modalBody");
    let modalFooter = document.getElementById("modalFooter");

    if (modalCard) {
        modalCard.style.maxHeight = "85vh";
        modalCard.style.display = "flex";
        modalCard.style.flexDirection = "column";
        modalCard.style.overflow = "hidden";
    }
    if (modalBody) {
        modalBody.style.overflowY = "auto";
        modalBody.style.maxHeight = "60vh";
        modalBody.style.paddingRight = "6px";
    }
    if (modalFooter) {
        modalFooter.style.flexShrink = "0";
    }

    document.getElementById("modalTitleGeneral").innerText = "Daftar Nota Utang — " + grup.pelanggan;
    document.getElementById("modalBody").innerHTML = `
        <div style="margin-bottom:10px; padding:8px 10px; background:#f3f6f5; border-radius:6px; font-size:13px;">
            <div>Total Utang: <strong>${formatRupiah(grup.totalUtang)}</strong></div>
            <div>Sudah Dibayar: <strong>${formatRupiah(grup.totalDibayar)}</strong></div>
            <div>Total Sisa Utang: <strong style="color:var(--red);">${formatRupiah(grup.totalSisa)}</strong></div>
            ${tombolBayarSekaligus}
        </div>
        <div>${daftarNotaHTML}</div>
    `;
    document.getElementById("modalFooter").innerHTML = `
        <button class="secondary-button" onclick="tutupModal()">Tutup</button>
    `;
    document.getElementById("modalOverlay").style.display = "flex";
}

function tandaiUtangLunas(index) {
    let utang = catatanUtang[index];
    if (!utang) return;
    utang.dibayar = Number(utang.total || 0);
    utang.sisa = 0;
    utang.status = "lunas";
    utang.tanggalLunas = new Date().toLocaleString("id-ID");
    simpanCatatanUtang();
    renderDaftarUtang();

    kirimPostUtangKeCloud({
        tipe: "lunasi_utang",
        id: utang.id,
        baris: utang.baris,
        tanggalLunas: utang.tanggalLunas,
        dibayar: utang.dibayar,
        sisa: 0,
        status: "lunas"
    }).then(function() {
        setTimeout(ambilUtangDariSheet, 1500);
    });
}

function bukaModalBayarUtang(index) {
    let utang = catatanUtang[index];
    if (!utang) return;

    let totalUtang = Number(utang.total || 0);
    let dibayar = Number(utang.dibayar || 0);
    let sisa = utang.sisa !== undefined ? Number(utang.sisa || 0) : Math.max(totalUtang - dibayar, 0);

    document.getElementById("modalTitleGeneral").innerText = "Bayar Utang";
    document.getElementById("modalBody").innerHTML = `
        <p>Pelanggan: <strong>${escapeHTML(utang.pelanggan || "-")}</strong></p>
        <p>Total: <strong>${formatRupiah(totalUtang)}</strong> | Sudah dibayar: <strong>${formatRupiah(dibayar)}</strong> | Sisa: <strong>${formatRupiah(sisa)}</strong></p>
        <div class="filter-group">
            <label>Jumlah pembayaran</label>
            <input type="number" id="jumlahBayarUtang" placeholder="Contoh: 10000" max="${sisa}">
        </div>
    `;
    document.getElementById("modalFooter").innerHTML = `
        <button class="secondary-button" onclick="tutupModal()">Batal</button>
        <button id="btnSimpanBayarUtang" type="button">Simpan Bayar</button>
    `;
    document.getElementById("btnSimpanBayarUtang").addEventListener("click", function() {
        bayarCicilanUtang(index);
    });
    document.getElementById("modalOverlay").style.display = "flex";
}

function bayarCicilanUtang(index) {
    let utang = catatanUtang[index];
    if (!utang) return;

    let totalUtang = Number(utang.total || 0);
    let dibayar = Number(utang.dibayar || 0);
    let sisa = utang.sisa !== undefined ? Number(utang.sisa || 0) : Math.max(totalUtang - dibayar, 0);
    let jumlah = Number(document.getElementById("jumlahBayarUtang").value || 0);

    if (jumlah <= 0) return alert("Jumlah pembayaran harus lebih dari 0.");
    if (jumlah > sisa) return alert("Pembayaran tidak boleh lebih dari sisa utang.");

    utang.dibayar = dibayar + jumlah;
    utang.sisa = Math.max(sisa - jumlah, 0);
    utang.status = utang.sisa <= 0 ? "lunas" : "belum_lunas";
    if (utang.status === "lunas") utang.tanggalLunas = new Date().toLocaleString("id-ID");
    if (!Array.isArray(utang.pembayaran)) utang.pembayaran = [];
    utang.pembayaran.push({
        tanggal: new Date().toLocaleString("id-ID"),
        jumlah: jumlah,
        catatan: "Cicilan"
    });

    simpanCatatanUtang();
    tutupModal();
    renderDaftarUtang();

    kirimPostUtangKeCloud({
        tipe: utang.status === "lunas" ? "lunasi_utang" : "update_utang",
        id: utang.id,
        baris: utang.baris,
        jumlahBayar: jumlah,
        dibayar: utang.dibayar,
        sisa: utang.sisa,
        status: utang.status,
        tanggalLunas: utang.tanggalLunas || ""
    }).then(function() {
        setTimeout(ambilUtangDariSheet, 1500);
    });
}

function tandaiUtangBatal(transaksi) {
    let id = buatIdTransaksi(transaksi);
    let utang = catatanUtang.find(u => u.id === id);
    if (!utang) return;
    utang.status = "batal";
    utang.sisa = 0;
    utang.tanggalBatal = new Date().toLocaleString("id-ID");
    simpanCatatanUtang();
    renderDaftarUtang();

    kirimPostUtangKeCloud({
        tipe: "batal_utang",
        id: utang.id,
        baris: utang.baris,
        status: "batal",
        tanggalBatal: utang.tanggalBatal
    }).then(function() {
        setTimeout(ambilUtangDariSheet, 1500);
    });
}

function bukaModalBayarSekaligusPelanggan(kunciEncoded) {
    let kunci = decodeURIComponent(kunciEncoded || "");
    let grup = kelompokkanUtangPerPelanggan().find(function(item) {
        return item.kunci === kunci;
    });
    if (!grup) return;

    let sisaTotal = Number(grup.totalSisa || 0);
    if (sisaTotal <= 0) {
        alert("Pelanggan ini sudah tidak memiliki sisa utang aktif.");
        return;
    }

    let modalCard = document.querySelector("#modalOverlay .modal-card");
    let modalBody = document.getElementById("modalBody");
    let modalFooter = document.getElementById("modalFooter");

    if (modalCard) {
        modalCard.style.maxHeight = "85vh";
        modalCard.style.display = "flex";
        modalCard.style.flexDirection = "column";
        modalCard.style.overflow = "hidden";
    }
    if (modalBody) {
        modalBody.style.overflowY = "auto";
        modalBody.style.maxHeight = "60vh";
        modalBody.style.paddingRight = "6px";
    }
    if (modalFooter) {
        modalFooter.style.flexShrink = "0";
    }

    document.getElementById("modalTitleGeneral").innerText = "Bayar Sekaligus — " + grup.pelanggan;
    document.getElementById("modalBody").innerHTML = `
        <p>Pelanggan: <strong>${escapeHTML(grup.pelanggan)}</strong> (${grup.jumlahNotaAktif} nota aktif)</p>
        <p>Total Utang: <strong>${formatRupiah(grup.totalUtang)}</strong> | Sudah Dibayar: <strong>${formatRupiah(grup.totalDibayar)}</strong></p>
        <p>Total Sisa Utang: <strong style="color:var(--red);">${formatRupiah(sisaTotal)}</strong></p>
        <div class="filter-group">
            <label for="jumlahBayarSekaligus">Jumlah pembayaran sekaligus</label>
            <input type="number" id="jumlahBayarSekaligus" placeholder="Contoh: 50000" max="${sisaTotal}" value="${sisaTotal}">
        </div>
        <div style="margin-top:8px;">
            <button class="btn-mini secondary-button" type="button" onclick="document.getElementById('jumlahBayarSekaligus').value = ${sisaTotal};">Isi Lunasi Semua (${formatRupiah(sisaTotal)})</button>
        </div>
    `;
    document.getElementById("modalFooter").innerHTML = `
        <button class="secondary-button" onclick="tutupModal()">Batal</button>
        <button id="btnSimpanBayarSekaligus" type="button">Simpan Pembayaran</button>
    `;

    document.getElementById("btnSimpanBayarSekaligus").addEventListener("click", function() {
        bayarUtangSekaligusPelanggan(kunci);
    });

    document.getElementById("modalOverlay").style.display = "flex";
}

function bayarUtangSekaligusPelanggan(kunci) {
    let grup = kelompokkanUtangPerPelanggan().find(function(item) {
        return item.kunci === kunci;
    });
    if (!grup) return;

    let sisaTotal = Number(grup.totalSisa || 0);
    let jumlahBayar = Number(document.getElementById("jumlahBayarSekaligus")?.value || 0);

    if (jumlahBayar <= 0) {
        return alert("Jumlah pembayaran harus lebih dari 0.");
    }
    if (jumlahBayar > sisaTotal) {
        return alert("Jumlah pembayaran tidak boleh melebihi total sisa utang (" + formatRupiah(sisaTotal) + ").");
    }

    let sisaDana = jumlahBayar;
    let waktuBayar = new Date().toLocaleString("id-ID");
    let daftarSinkron = [];

    // Alokasikan pembayaran dari nota aktif paling awal
    grup.nota.forEach(function(n) {
        if (sisaDana <= 0 || n.batal || n.lunas || n.sisa <= 0) return;

        let utang = catatanUtang[n.indexAsli];
        if (!utang) return;

        let totalNota = Number(utang.total || 0);
        let dibayarLama = Number(utang.dibayar || 0);
        let sisaNotaLama = utang.sisa !== undefined
            ? Math.max(Number(utang.sisa) || 0, 0)
            : Math.max(totalNota - dibayarLama, 0);

        let potong = Math.min(sisaNotaLama, sisaDana);
        let dibayarBaru = dibayarLama + potong;
        let sisaNotaBaru = Math.max(sisaNotaLama - potong, 0);
        let jadiLunas = sisaNotaBaru <= 0;

        utang.dibayar = dibayarBaru;
        utang.sisa = sisaNotaBaru;
        utang.status = jadiLunas ? "lunas" : "belum_lunas";
        if (jadiLunas) {
            utang.tanggalLunas = waktuBayar;
        }
        if (!Array.isArray(utang.pembayaran)) {
            utang.pembayaran = [];
        }
        utang.pembayaran.push({
            tanggal: waktuBayar,
            jumlah: potong,
            catatan: "Bayar sekaligus"
        });

        sisaDana -= potong;

        daftarSinkron.push({
            tipe: jadiLunas ? "lunasi_utang" : "update_utang",
            id: utang.id,
            baris: utang.baris,
            jumlahBayar: potong,
            dibayar: dibayarBaru,
            sisa: sisaNotaBaru,
            status: utang.status,
            tanggalLunas: utang.tanggalLunas || ""
        });
    });

    simpanCatatanUtang();
    tutupModal();
    renderDaftarUtang();

    if (daftarSinkron.length > 0) {
        Promise.all(daftarSinkron.map(function(payload) {
            return kirimPostUtangKeCloud(payload);
        })).then(function() {
            setTimeout(ambilUtangDariSheet, 1500);
        });
    }
}

function tampilkanRekapHariIni() {
    let elJumlah = document.getElementById("jumlahTransaksiHariIni");
    let elOmzet = document.getElementById("omzetHariIni");
    if(!elJumlah || !elOmzet) return;

    let hariIni = new Date().toLocaleDateString("id-ID");
    let totalT = 0;
    let totalO = 0;

    riwayatTransaksi.forEach(function(t) {
        if (t.tanggal && t.tanggal.includes(hariIni) && !transaksiSudahBatal(t)) {
            totalT++;
            totalO += Number(t.total || 0);
        }
    });

    elJumlah.innerHTML = "Jumlah Transaksi: " + totalT;
    elOmzet.innerHTML = "Omzet Hari Ini: " + formatRupiah(totalO);
}

//======================================================
// 9. MENU LAPORAN (FILTER & GRAFIK)
//======================================================

function inisialisasiLaporan() {
    setFilterCepat('hari_ini');
}

function setFilterCepat(tipe) {
    let tglAwal = document.getElementById("lapTanggalAwal");
    let tglAkhir = document.getElementById("lapTanggalAkhir");
    let hariIni = new Date();
    
    const formatDate = (dateObj) => {
        const tahun = dateObj.getFullYear();
        const bulan = String(dateObj.getMonth() + 1).padStart(2, "0");
        const tanggal = String(dateObj.getDate()).padStart(2, "0");
        return `${tahun}-${bulan}-${tanggal}`;
    };

    if (tipe === 'semua') {
        tglAwal.value = "";
        tglAkhir.value = "";
    } 
    else if (tipe === 'hari_ini') {
        tglAwal.value = formatDate(hariIni);
        tglAkhir.value = formatDate(hariIni);
    } 
    else if (tipe === 'minggu_ini') {
        let mingguLalu = new Date(hariIni);
        mingguLalu.setDate(hariIni.getDate() - 6);
        tglAwal.value = formatDate(mingguLalu);
        tglAkhir.value = formatDate(hariIni);
    } 
    else if (tipe === 'bulan_ini') {
        let awalBulan = new Date(hariIni.getFullYear(), hariIni.getMonth(), 1);
        let akhirBulan = new Date(hariIni.getFullYear(), hariIni.getMonth() + 1, 0);
        tglAwal.value = formatDate(awalBulan);
        tglAkhir.value = formatDate(akhirBulan);
    } 
    else if (tipe === 'tahun_ini') {
        let awalTahun = new Date(hariIni.getFullYear(), 0, 1);
        let akhirTahun = new Date(hariIni.getFullYear(), 11, 31);
        tglAwal.value = formatDate(awalTahun);
        tglAkhir.value = formatDate(akhirTahun);
    }
    filterLaporan();
}

function parseTanggalID(tglString) {
    if (!tglString) return new Date();
    
    // Pecah string jika mengandung koma (misal: "06/07/2026, 17.54.44")
    let murniTgl = tglString.split(',')[0].trim();
    let bagian = murniTgl.split('/');
    
    if (bagian.length === 3) {
        let hari = parseInt(bagian[0], 10);
        let bulan = parseInt(bagian[1], 10) - 1; // Bulan di JS dimulai dari indeks 0
        let tahun = parseInt(bagian[2], 10);
        return new Date(tahun, bulan, hari);
    }
    
    return new Date(tglString);
}

function filterLaporan() {
    let strAwal = document.getElementById("lapTanggalAwal").value;
    let strAkhir = document.getElementById("lapTanggalAkhir").value;

    let tglAwal = strAwal ? new Date(strAwal) : null;
    let tglAkhir = strAkhir ? new Date(strAkhir) : null;
    if (tglAwal) tglAwal.setHours(0, 0, 0, 0);
    if (tglAkhir) tglAkhir.setHours(23, 59, 59, 999);

    let riwayatData = JSON.parse(localStorage.getItem("cacheDataRiwayat")) || [];

    let dataTersaring = riwayatData.filter(function(t) {
        let tglTransaksi = parseTanggalID(t.tanggal);
        if (transaksiSudahBatal(t)) return false;
        if (tglAwal && tglTransaksi < tglAwal) return false;
        if (tglAkhir && tglTransaksi > tglAkhir) return false;
        return true;
    });

    renderTabelLaporan(dataTersaring);
    renderGrafikPenjualan(dataTersaring);
    renderBarangTerlaris(dataTersaring);
}

function renderTabelLaporan(data) {
    let tbody = document.getElementById("bodyLaporan");
    if(!tbody) return;
    tbody.innerHTML = "";

    let totalOmzet = 0;
    let totalLaba = 0;
    let totalTransaksi = data.length;

    data.forEach(function(t) {
        let jumlahItem = hitungJumlahItemRiwayat(t);
        
        let omzet = Number(t.total) || 0;
        let laba = Number(t.totalLaba) || 0;
        totalOmzet += omzet;
        totalLaba += laba;

        let bagianTgl = t.tanggal.split(',');
        let tglPendek = bagianTgl[0];
        let jamPendek = bagianTgl[1] || "";

        tbody.innerHTML += `<tr>
            <td>${tglPendek} <span style="font-size:11px; color:#6d6a61;">${jamPendek}</span></td>
            <td>${t.kasir}</td>
            <td style="text-align: center;">${jumlahItem}</td>
            <td>${formatRupiah(omzet)}</td>
            <td style="color: var(--green-dark); font-weight: bold;">${formatRupiah(laba)}</td>
        </tr>`;
    });

    if (data.length === 0) tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px;">Belum ada transaksi.</td></tr>`;

    document.getElementById("lapOmzet").innerText = formatRupiah(totalOmzet);
    document.getElementById("lapLaba").innerText = formatRupiah(totalLaba);
    document.getElementById("lapTransaksi").innerText = totalTransaksi;
}

function ambilRincianBarangTransaksi(t) {
    let items = ambilItemsRiwayat(t);
    if (items.length > 0) return items;

    if (!t.daftar || t.daftar.trim() === "") return [];

    let baris = t.daftar.split("\n").map(x => x.trim()).filter(Boolean);
    let hasil = [];
    for (let i = 0; i < baris.length; i++) {
        let detail = baris[i + 1] || "";
        let cocok = detail.match(/^(\d+)\s*x\s*Rp\s*([\d.]+)\s*=\s*Rp\s*([\d.]+)/i);
        if (!cocok) continue;

        let nama = baris[i];
        let jumlah = Number(cocok[1]) || 0;
        let harga = Number(cocok[2].replace(/\./g, "")) || 0;
        let subtotal = Number(cocok[3].replace(/\./g, "")) || harga * jumlah;
        hasil.push({
            nama: nama,
            jumlah: jumlah,
            harga: harga,
            subtotal: subtotal,
            laba: 0
        });
        i++;
    }
    return hasil;
}

function normalisasiNamaBarang(nama) {
    return String(nama || "").trim().toLowerCase();
}

function ambilMasterBarangUntukLaba() {
    if (Array.isArray(dataBarang) && dataBarang.length > 0) return dataBarang;
    try {
        return JSON.parse(localStorage.getItem("cacheDataBarang")) || [];
    } catch (e) {
        return [];
    }
}

function cariMasterBarangUntukItem(item) {
    let master = ambilMasterBarangUntukLaba();
    let kodeItem = String(item.kode || "").trim();
    let namaItem = normalisasiNamaBarang(item.nama);

    return master.find(function(barang) {
        let kodeBarang = String(barang.kode || "").trim();
        let namaBarang = normalisasiNamaBarang(barang.nama);
        return (kodeItem && kodeBarang === kodeItem) || (namaItem && namaBarang === namaItem);
    });
}

function hitungLabaItemTerjual(item) {
    let jumlah = Number(item.jumlah || 0);
    let labaTersimpan = Number(item.laba || 0);
    if (labaTersimpan !== 0) return labaTersimpan;

    let master = cariMasterBarangUntukItem(item);
    let modal = Number(item.modal || master?.modal || 0);
    let harga = Number(item.harga || master?.harga || 0);

    if (modal <= 0 || harga <= 0 || jumlah <= 0) return 0;
    return (harga - modal) * jumlah;
}

function renderBarangTerlaris(data) {
    let tbody = document.getElementById("bodyBarangTerlaris");
    if (!tbody) return;

    let rekap = {};
    data.forEach(function(t) {
        ambilRincianBarangTransaksi(t).forEach(function(item) {
            let nama = item.nama || "-";
            let kode = item.kode || nama.toLowerCase();
            if (!rekap[kode]) {
                rekap[kode] = {
                    nama: nama,
                    jumlah: 0,
                    omzet: 0,
                    laba: 0
                };
            }
            rekap[kode].jumlah += Number(item.jumlah || 0);
            rekap[kode].omzet += Number(item.subtotal || (Number(item.harga || 0) * Number(item.jumlah || 0)));
            rekap[kode].laba += hitungLabaItemTerjual(item);
        });
    });

    let daftar = Object.values(rekap)
        .sort((a, b) => b.jumlah - a.jumlah || b.omzet - a.omzet)
        .slice(0, 10);

    tbody.innerHTML = "";
    if (daftar.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px;">Belum ada barang terjual.</td></tr>`;
        return;
    }

    daftar.forEach(function(item, index) {
        tbody.innerHTML += `
            <tr>
                <td style="text-align: center;">${index + 1}</td>
                <td>${escapeHTML(item.nama)}</td>
                <td style="text-align: center; font-weight: bold;">${item.jumlah}</td>
                <td>${formatRupiah(item.omzet)}</td>
                <td style="color: var(--green-dark); font-weight: bold;">${formatRupiah(item.laba)}</td>
            </tr>
        `;
    });
}

function renderGrafikPenjualan(dataTersaring) {
    let ctxEl = document.getElementById('grafikPenjualan');
    if(!ctxEl) return;
    let ctx = ctxEl.getContext('2d');
    
    let rekapHarian = {};
    dataTersaring.forEach(t => {
        let tgl = t.tanggal.split(',')[0];
        if (!rekapHarian[tgl]) rekapHarian[tgl] = 0;
        rekapHarian[tgl] += Number(t.total) || 0;
    });

    let labelsTanggal = Object.keys(rekapHarian);
    let dataOmzet = Object.values(rekapHarian);

    if (grafikLaporan) grafikLaporan.destroy();

    grafikLaporan = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labelsTanggal.length > 0 ? labelsTanggal : ['Belum ada data'],
            datasets: [{
                label: 'Omzet Penjualan (Rp)',
                data: dataOmzet.length > 0 ? dataOmzet : [0],
                borderColor: '#146b5c',
                backgroundColor: 'rgba(20, 107, 92, 0.15)',
                borderWidth: 3,
                pointBackgroundColor: '#d69a2d',
                fill: true,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true } }
        }
    });
}

function exportCSVLaporan() {
    let riwayatData = JSON.parse(localStorage.getItem("cacheDataRiwayat")) || [];
    if (riwayatData.length === 0) return alert("Tidak ada data transaksi.");

    let csv = "\uFEFFTanggal,Kasir,Jumlah Item,Total Omzet,Total Laba,Rincian Barang\n";
    
    let strAwal = document.getElementById("lapTanggalAwal").value;
    let strAkhir = document.getElementById("lapTanggalAkhir").value;
    let tglAwal = strAwal ? new Date(strAwal) : null;
    let tglAkhir = strAkhir ? new Date(strAkhir) : null;
    if (tglAwal) tglAwal.setHours(0, 0, 0, 0);
    if (tglAkhir) tglAkhir.setHours(23, 59, 59, 999);

    let dataTersaring = riwayatData.filter(function(t) {
        let tglTransaksi = parseTanggalID(t.tanggal);
        if (tglAwal && tglTransaksi < tglAwal) return false;
        if (tglAkhir && tglTransaksi > tglAkhir) return false;
        return true;
    });

    csv += dataTersaring.map(t => {
        let jml = 0;
        if (t.daftar && t.daftar.trim() !== "") jml = t.daftar.trim().split('\n').length;
        return `"${t.tanggal}","${t.kasir}",${jml},${t.total},${t.totalLaba || 0},"${(t.daftar || "").replace(/\n/g, " | ")}"`;
    }).join("\n");

    let blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    let link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `Laporan_Warung_${Date.now()}.csv`;
    link.click();
}

function printLaporan() {
    let isiLaporan = document.getElementById("tabelLaporan").outerHTML;
    let omzet = document.getElementById("lapOmzet").innerText;
    let laba = document.getElementById("lapLaba").innerText;
    let trx = document.getElementById("lapTransaksi").innerText;

    let jendelaPrint = window.open('', '_blank');
    jendelaPrint.document.write(`
        <html><head><title>Laporan Warung</title>
        <style>body{font-family:sans-serif;padding:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px}th{background:#f4f4f4}.summary{display:flex;justify-content:space-around;background:#eee;padding:15px;font-weight:bold}</style>
        </head><body>
        <h2 style="text-align:center">LAPORAN PENJUALAN KASIR</h2>
        <div class="summary"><div>Transaksi: ${trx}</div><div>Omzet: ${omzet}</div><div>Laba: ${laba}</div></div>
        ${isiLaporan}
        <script>setTimeout(() => {window.print(); window.close();}, 800);</script>
        </body></html>
    `);
    jendelaPrint.document.close();
}

//======================================================
// 10. UTILITAS
//======================================================

function formatRupiah(angka) {
    return "Rp " + (Number(angka) || 0).toLocaleString("id-ID");
}

function escapeHTML(teks) {
    return String(teks ?? "").replace(/[&<>"']/g, function(karakter) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[karakter];
    });
}

function tampilkanTanggal() {
    let el = document.getElementById("tanggalTransaksi");
    if(el) el.innerHTML = new Date().toLocaleString("id-ID");
}

function resetNomorTransaksi() {
    alert("Penomoran otomatis diatur oleh sistem Cloud.");
}

function hitungTotalLaba() {
    let tl = 0;
    daftarItem.forEach(i => tl += Number(i.laba || 0));
    return tl;
}
//======================================================
// PHASE 3: MODUL LOGIKA DASHBOARD UTAMA
//======================================================
function updateDashboard() {
    let elOmzet = document.getElementById("dashOmzet");
    let elLaba = document.getElementById("dashLaba");
    let elTransaksi = document.getElementById("dashTransaksi");
    let elemenHampirHabis = document.querySelectorAll("#dashHampirHabis");
    let elemenHabis = document.querySelectorAll("#dashHabis");

    // Pastikan elemen dashboard ada di HTML sebelum diisi
    if (!elOmzet) return; 

    let hariIni = new Date().toLocaleDateString("id-ID");
    let totalOmzet = 0;
    let totalLaba = 0;
    let totalTransaksi = 0;

    // 1. Hitung Rekap Transaksi Hari Ini berdasarkan Cache Riwayat Cloud
    let riwayatData = JSON.parse(localStorage.getItem("cacheDataRiwayat")) || [];
    riwayatData.forEach(function(t) {
        if (t.tanggal && t.tanggal.includes(hariIni) && !transaksiSudahBatal(t)) {
            totalTransaksi++;
            totalOmzet += Number(t.total || 0);
            totalLaba += Number(t.totalLaba || 0);
        }
    });

    // 2. Hitung Status Stok Barang berdasarkan Cache Data Barang
    let jmlHampirHabis = 0;
    let jmlHabis = 0;
    
    let barangData = JSON.parse(localStorage.getItem("cacheDataBarang")) || [];
    barangData.forEach(function(b) {
        let stok = Number(b.stok || 0);
        if (stok <= 0) {
            jmlHabis++;
        } else if (stok <= 5) {
            jmlHampirHabis++;
        }
    });

    // 3. Tampilkan Hasil Hitungan ke Layar Dashboard Utama
    elOmzet.innerText = formatRupiah(totalOmzet);
    elLaba.innerText = formatRupiah(totalLaba);
    elTransaksi.innerText = totalTransaksi;
    elemenHampirHabis.forEach(el => el.innerText = jmlHampirHabis);
    elemenHabis.forEach(el => el.innerText = jmlHabis);
}
//======================================================
// PHASE 7: MODUL BARCODE SCANNER KAMERA 
//======================================================

let scannerKamera = null;
let sistemSedangMembaca = false; // Pengunci agar tidak terjadi scan ganda dalam 1 detik

// 1. Fungsi menyalakan mesin kamera
function nyalakanScannerKamera() {
    let wadahKamera = document.getElementById("reader");
    if (!wadahKamera) return;

    // Jika mesin scanner sebelumnya masih menggantung, bersihkan dulu
    if (scannerKamera) {
        scannerKamera.clear().catch(err => console.log("Gagal membersihkan scanner lama:", err));
    }

    // Set tampilan teks indikator bawah kamera
    let statusTxt = document.getElementById("statusScan");
    if (statusTxt) {
        statusTxt.innerHTML = "🟢 Kamera Aktif (Dekatkan Barcode Produk)";
        statusTxt.style.color = "var(--green)";
    }

    // Inisialisasi konfigurasi Html5QrcodeScanner
    scannerKamera = new Html5QrcodeScanner("reader", { 
        fps: 15,                               // Kecepatan membaca frame per detik
        qrbox: { width: 260, height: 160 },   // Dimensi kotak target barcode di layar
        aspectRatio: 1.0
    }, false);

    // Jalankan kamera dan pasang fungsi tangkapan sukses & gagal
    scannerKamera.render(ketikaBarcodeTerbaca, ketikaScanGagal);
}

// 2. Fungsi eksekusi ketika kamera berhasil mengenali kode barcode
function ketikaBarcodeTerbaca(decodedText, decodedResult) {
    if (sistemSedangMembaca) return; // Kunci frame agar tidak duplikasi scan
    sistemSedangMembaca = true; 

    bunyiBipKasir(); // Bunyi cekrek kasir

    document.getElementById("statusScan").innerHTML = `⚡ Barcode Terbaca: ${decodedText}`; 
    document.getElementById("statusScan").style.color = "var(--yellow)"; 

    let selectElement = document.getElementById("pilihBarang"); 
    let ketemu = false; 

    // 1. TAHAP SATU: Cari di Database Internal Toko Anda Sendiri
    for (let i = 1; i < selectElement.options.length; i++) { 
        let valueData = selectElement.options[i].value; 
        if (valueData === "") continue; 

        let pecahData = valueData.split("|"); 
        let kodeDatabase = pecahData[0]; 

        if (kodeDatabase === decodedText) { 
            selectElement.value = valueData; 
            isiBarangOtomatis(); // Masukkan form
            tambahBarang(); // Masukkan keranjang belanja
            
            document.getElementById("statusScan").innerHTML = `✅ Masuk Keranjang: ${pecahData[1]}`; 
            document.getElementById("statusScan").style.color = "var(--green)"; 
            ketemu = true; 
            break; 
        }
    }

    // 2. TAHAP DUA: Jika Tidak Ada di Toko, Cari Otomatis ke Kamus 32rb Barcode (Cloud)
    if (!ketemu) {
        document.getElementById("statusScan").innerHTML = "🔍 Mencari di Kamus Nasional...";
        document.getElementById("statusScan").style.color = "var(--muted)"; 
        
        // Fungsi callback penangkap respon dari server Google Sheets
        window.responKamusBarcode = function(hasil) {
            if (hasil.ketemu) {
                // Jika ketemu di Kamus 32rb data, langsung pindah menu dan tembak form modal
                bukaMenu('barang'); 
                bukaModalBarang('tambah'); 
                
                // Isi form otomatis secara instan tanpa ketik!
                document.getElementById("modalKode").value = decodedText; 
                document.getElementById("modalNama").value = hasil.nama; 
                document.getElementById("modalKategori").value = hasil.kategori || "Makanan"; 
                
                document.getElementById("statusScan").innerHTML = `✨ Terdeteksi: ${hasil.nama}`;
                document.getElementById("statusScan").style.color = "var(--green)"; 
                
                // Fokuskan kursor langsung ke form Harga Jual biar kasir tinggal ketik angka harga saja
                setTimeout(() => {
                    document.getElementById("modalHarga").focus(); 
                }, 150);
                
                alert(`📦 Produk Dikenal!\n"${hasil.nama}" otomatis diinput ke sistem.\n\nSilakan isi Harga Modal, Harga Jual, dan Stok untuk mendaftarkannya di toko Anda.`);
            } else {
                // Jika benar-benar asing (tidak ada di kamus juga)
                let mauDaftar = confirm(`Barcode "${decodedText}" tidak ada di toko maupun kamus nasional.\nMau daftarkan manual dari nol?`);
                if (mauDaftar) {
                    bukaMenu('barang'); 
                    bukaModalBarang('tambah'); 
                    document.getElementById("modalKode").value = decodedText; 
                }
            }
        };

        // Kirim perintah JSONP aman ke Google Sheets Tab Kamus
        let scriptLama = document.getElementById("cariKamus");
        if (scriptLama) scriptLama.remove();
        
        let script = document.createElement("script");
        script.id = "cariKamus";
        script.src = WEB_APP_URL + `?callback=responKamusBarcode&tipe=cari_kamus_barcode&kode=${encodeURIComponent(decodedText)}`; 
        document.body.appendChild(script);
    }

    // Mengunci scanner selama 2 detik sebelum scan item berikutnya
    setTimeout(() => {
        sistemSedangMembaca = false; 
        if (document.getElementById("menuKasir").style.display === "block") { 
            document.getElementById("statusScan").innerHTML = "🟢 Kamera Aktif (Dekatkan Barcode Produk)"; 
            document.getElementById("statusScan").style.color = "var(--green)"; 
        }
    }, 2000);
}

// 3. Fungsi penanganan ketika scan gagal / sedang mencari fokus
function ketikaScanGagal(error) {
    // Dibiarkan kosong agar tidak membanjiri tab console browser 
    // saat kamera sedang berkedip mencari fokus barcode produk
}

// 4. Pembuat efek suara digital pendek (Bip!) tanpa aset file eksternal
function bunyiBipKasir() {
    try {
        let audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = 'sine';
        osc.frequency.value = 1300; // Frekuensi suara kasir nyaring
        gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.07); // Durasi bunyi pendek
    } catch (e) {
        console.log("Audio konteks tertahan keamanan browser.");
    }
}

//======================================================
// INTERAKSI DASHBOARD KE MASTER BARANG
//======================================================
function klikDashboardStok(kondisi) {
    // 1. Pindah halaman ke menu data barang terlebih dahulu
    bukaMenu('barang');
    
    // 2. Kosongkan kolom pencarian teks agar tidak bentrok
    let inputCari = document.getElementById("cariBarangMaster");
    let selectKategori = document.getElementById("filterKategoriMaster");
    if (inputCari) inputCari.value = "";
    if (selectKategori) selectKategori.value = "Semua";

    // 3. Saring baris tabel berdasarkan kondisi stoknya
    let tbody = document.getElementById("bodyBarangMaster");
    if (!tbody) return;
    
    let baris = tbody.getElementsByTagName("tr");
    for (let i = 0; i < baris.length; i++) {
        let cells = baris[i].getElementsByTagName("td");
        if (cells.length < 8) continue;

        // Ambil angka stok asli yang berada di dalam badge (kolom ke-8 / indeks 7)
        let badgeSpan = cells[7].querySelector(".badge");
        let stok = badgeSpan ? parseInt(badgeSpan.innerText, 10) : 0;

        if (kondisi === 'habis') {
            // Tampilkan hanya jika stoknya 0 atau kurang
            baris[i].style.display = (stok <= 0) ? "" : "none";
        } else if (kondisi === 'hampir_habis') {
            // Tampilkan hanya jika stoknya di antara 1 sampai 5
            baris[i].style.display = (stok > 0 && stok <= 5) ? "" : "none";
        }
    }
}
