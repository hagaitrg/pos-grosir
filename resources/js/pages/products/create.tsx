import { Head } from '@inertiajs/react';
import { PackagePlus } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import type {
    CategoryOption,
    UnitOption,
} from '@/components/products/product-form';
import { ProductForm } from '@/components/products/product-form';
import { create, index } from '@/routes/products';

type Props = {
    categories: CategoryOption[];
    units: UnitOption[];
};

export default function ProductsCreate({ categories, units }: Props) {
    return (
        <>
            <Head title="Tambah Barang" />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title="Tambah Barang"
                    description="Daftarkan barang baru lengkap dengan satuan dasar, HPP, stok awal, dan harga jual multi-satuan grosir."
                    icon={PackagePlus}
                    tone="mint"
                />

                <ProductForm
                    mode="create"
                    categories={categories}
                    units={units}
                />
            </div>
        </>
    );
}

ProductsCreate.layout = {
    breadcrumbs: [
        {
            title: 'Daftar Barang',
            href: index(),
        },
        {
            title: 'Tambah Barang',
            href: create(),
        },
    ],
};
