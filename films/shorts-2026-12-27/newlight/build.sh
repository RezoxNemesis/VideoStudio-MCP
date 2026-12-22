ispc -O3 --opt=fast-math --target=avx512skx-x16 --pic cell.ispc -o cell.o 2>&1 | grep -E "Error" -A3 | head -20
g++ -shared -o cell.so cell.o
