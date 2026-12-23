import { Head, Link } from '@inertiajs/react';
import { History, Pencil } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import type {
    CategoryOption,
    EditableProduct,
    UnitOption,
} from '@/components/products/product-form';
import { ProductForm } from '@/components/products/product-form';
import { Button } from '@/components/ui/button';
import { index } from '@/routes/products';
import { index as priceHistoriesIndex } from '@/routes/products/price-histories';

type Props = {
    product: EditableProduct;
    categories: CategoryOption[];
    units: UnitOption[];
};

export default function ProductsEdit({ product, categories, units }: Props) {
    return (
        <>
            <Head title={`Edit Barang — ${product.name}`} />

            <div className="flex flex-1 flex-col gap-6 p-5 md:p-6">
                <PageHeader
                    title={`Edit Barang: ${product.name}`}
                    description={`SKU ${product.sku} — Setiap perubahan HPP atau harga jual otomatis tercatat ke riwayat perubahan harga.`}
                    icon={Pencil}
                    tone="mint"
                    action={
                        <Button variant="outline" asChild>
                            <Link href={priceHistoriesIndex(product.id)}>
                                <History className="size-4" />
                                Riwayat Harga
                            </Link>
                        </Button>
                    }
                />

                <ProductForm
                    mode="edit"
                    product={product}
                    categories={categories}
                    units={units}
                />
            </div>
        </>
    );
}

ProductsEdit.layout = {
    breadcrumbs: [
        {
            title: 'Daftar Barang',
            href: index(),
        },
        {
            title: 'Edit Barang',
            href: '#',
        },
    ],
};
