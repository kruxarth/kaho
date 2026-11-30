"""Convert the ARASAAC PNG originals (raw/picto) to the 256px WebP files the app loads."""
import glob, os
from PIL import Image
root = os.path.join(os.path.dirname(__file__), '..')
for f in glob.glob(os.path.join(root, 'raw/picto/*.png')):
    out = os.path.join(root, 'assets/picto', os.path.basename(f)[:-4] + '.webp')
    if os.path.exists(out):
        continue
    im = Image.open(f).convert('RGBA')
    im.thumbnail((256, 256), Image.LANCZOS)
    im.save(out, 'WEBP', quality=88, method=6)
